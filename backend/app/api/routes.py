from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
import uuid
from datetime import datetime, timezone

from app.core.database import get_db
from app.core.models import Organization, User, Subscription, SubscriptionStatus, EmailConnection, EmailProvider, AutomationRule, ProcessedTask, TaskStatus
from app.core.security import encrypt_token, decrypt_token
from app.services.ai_processor import process_email_with_ai
from app.services.email_fetcher import fetch_and_process_emails
from app.api.billing import router as billing_router
from app.api.settings import router as settings_router
from app.api.ksef import router as ksef_router

router = APIRouter(prefix="/api/v1", tags=["Organizations"])
router.include_router(billing_router)
router.include_router(settings_router)
router.include_router(ksef_router)

class OrgCreate(BaseModel):
    name: str
    owner_email: EmailStr
    owner_password: str

class OrgResponse(BaseModel):
    id: str
    name: str
    created_at: datetime
    subscription_status: str
    plan_name: str

@router.post("/organizations", response_model=OrgResponse, status_code=status.HTTP_201_CREATED)
def create_organization(data: OrgCreate, db: Session = Depends(get_db)):
    """Rejestracja nowej firmy (organizacji) z kontem właściciela."""
    # Sprawdź czy email nie istnieje
    existing = db.query(User).filter(User.email == data.owner_email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email już zarejestrowany")
    
    org = Organization(name=data.name)
    db.add(org)
    db.flush()
    
    # Hash hasła (w produkcji: bcrypt)
    import hashlib
    pwd_hash = hashlib.sha256(data.owner_password.encode()).hexdigest()
    
    user = User(
        email=data.owner_email,
        password_hash=pwd_hash,
        organization_id=org.id
    )
    db.add(user)
    
    # Domyślna subskrypcja (trial)
    from dateutil.relativedelta import relativedelta
    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.TRIALING,
        plan_name="starter",
        current_period_end=datetime.now(timezone.utc) + relativedelta(months=1)
    )
    db.add(sub)
    
    db.commit()
    db.refresh(org)
    
    return OrgResponse(
        id=str(org.id),
        name=org.name,
        created_at=org.created_at,
        subscription_status=sub.status.value,
        plan_name=sub.plan_name
    )

class EmailInput(BaseModel):
    sender: str
    subject: str
    body_content: str

class ExtractionResponse(BaseModel):
    category: str
    summary: str
    extracted_fields: dict
    suggested_reply: str

@router.post("/process-email", response_model=ExtractionResponse)
async def process_incoming_email(data: EmailInput, org_id: str = "org_default_demo", db: Session = Depends(get_db)):
    """Endpoint do przetwarzania wiadomości e-mail przez AI."""
    # Sprawdź subskrypcję
    import uuid
    org = db.query(Organization).filter(Organization.id == uuid.UUID(org_id)).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    sub = org.subscription
    if not sub or sub.status not in [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]:
        raise HTTPException(status_code=402, detail="Wymagana aktywna subskrypcja")
    
    try:
        result = await process_email_with_ai(data.sender, data.subject, data.body_content)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class EmailConnectRequest(BaseModel):
    provider: str  # gmail, microsoft, imap
    email: str
    password: str  # App password lub token

@router.post("/organizations/{org_id}/email-connection")
def connect_email(org_id: uuid.UUID, data: EmailConnectRequest, db: Session = Depends(get_db)):
    """Podłącza skrzynkę e-mail (IMAP/OAuth) do organizacji."""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    # Szyfrujemy token (email:password lub OAuth token)
    token_data = f"{data.email}:{data.password}"
    encrypted = encrypt_token(token_data)
    
    conn = db.query(EmailConnection).filter(EmailConnection.organization_id == org_id).first()
    if conn:
        conn.encrypted_token = encrypted
        conn.provider = data.provider
        conn.is_active = True
    else:
        conn = EmailConnection(
            organization_id=org_id,
            provider=data.provider,
            encrypted_token=encrypted,
            is_active=True
        )
        db.add(conn)
    
    db.commit()
    return {"status": "connected", "provider": data.provider}

@router.post("/organizations/{org_id}/sync-emails")
async def sync_emails(org_id: uuid.UUID, db: Session = Depends(get_db)):
    """Ręczne uruchomienie synchronizacji e-maili (dla testów)."""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    # Sprawdź subskrypcję
    sub = org.subscription
    if not sub or sub.status not in [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]:
        raise HTTPException(status_code=402, detail="Wymagana aktywna subskrypcja")
    
    result = await fetch_and_process_emails(org_id, db, process_email_with_ai)
    return result

@router.get("/organizations/{org_id}/tasks")
def get_tasks(org_id: uuid.UUID, status_filter: Optional[str] = None, db: Session = Depends(get_db)):
    """Lista zadań do zatwierdzenia (kolejka Human-in-the-loop)."""
    query = db.query(ProcessedTask).filter(ProcessedTask.organization_id == org_id)
    if status_filter:
        query = query.filter(ProcessedTask.status == status_filter)
    tasks = query.order_by(ProcessedTask.created_at.desc()).limit(100).all()
    
    return [{
        "id": str(t.id),
        "subject": t.source_subject,
        "snippet": t.source_snippet,
        "category": t.extracted_data.get("category"),
        "summary": t.extracted_data.get("summary"),
        "extracted": t.extracted_data.get("extracted_fields"),
        "draft_reply": t.draft_reply,
        "status": t.status.value,
        "created_at": t.created_at.isoformat()
    } for t in tasks]

class TaskAction(BaseModel):
    action: str  # approve, reject, edit_reply
    reply_text: Optional[str] = None

@router.post("/tasks/{task_id}/action")
def task_action(task_id: uuid.UUID, data: TaskAction, db: Session = Depends(get_db)):
    """Akcja na zadaniu: zatwierdź, odrzuć, edytuj odpowiedź."""
    task = db.query(ProcessedTask).filter(ProcessedTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Zadanie nie znalezione")
    
    if data.action == "approve":
        task.status = TaskStatus.APPROVED
        # Tutaj w produkcji: wyślij e-mail przez SMTP/API
    elif data.action == "reject":
        task.status = TaskStatus.REJECTED
    elif data.action == "edit_reply" and data.reply_text:
        task.draft_reply = data.reply_text
    else:
        raise HTTPException(status_code=400, detail="Nieprawidłowa akcja")
    
    db.commit()
    return {"status": "ok", "task_status": task.status.value}

@router.get("/organizations/{org_id}/stats")
def get_stats(org_id: uuid.UUID, db: Session = Depends(get_db)):
    """Statystyki dashboardu."""
    from sqlalchemy import func
    total = db.query(func.count(ProcessedTask.id)).filter(ProcessedTask.organization_id == org_id).scalar()
    pending = db.query(func.count(ProcessedTask.id)).filter(
        ProcessedTask.organization_id == org_id,
        ProcessedTask.status == TaskStatus.PENDING_APPROVAL
    ).scalar()
    approved = db.query(func.count(ProcessedTask.id)).filter(
        ProcessedTask.organization_id == org_id,
        ProcessedTask.status == TaskStatus.APPROVED
    ).scalar()
    
    return {
        "total_processed": total,
        "pending_approval": pending,
        "approved_sent": approved,
        "time_saved_hours": round(total * 0.15, 1)  # szacunkowo 9 min na mail
    }
