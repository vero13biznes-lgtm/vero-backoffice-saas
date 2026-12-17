import re
import uuid
import bcrypt
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Request, Header
from sqlalchemy.orm import Session
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import List

from app.core.database import get_db
from app.core.models import Organization, User, Subscription, SubscriptionStatus, EmailConnection, EmailProvider, AutomationRule, ProcessedTask, TaskStatus
from app.core.security import encrypt_token, decrypt_token, hash_password, verify_password, sanitize_html, validate_email_format, validate_password_strength
from app.services.ai_processor import process_email_with_ai
from app.services.email_fetcher import fetch_and_process_emails
from app.api.billing import router as billing_router
from app.api.settings import router as settings_router
from app.api.ksef import router as ksef_router
from app.core.auth import get_current_org, create_access_token, verify_token
from app.core.security import sanitize_html, validate_email_format, validate_password_strength, hash_password, verify_password
from app.core.audit import audit_log
from sqlalchemy.exc import IntegrityError
from dateutil.relativedelta import relativedelta
from sqlalchemy.exc import IntegrityError

router = APIRouter(prefix="/api/v1", tags=["Organizations"])
router.include_router(billing_router)
router.include_router(settings_router)
router.include_router(ksef_router)

# --- Constants & Config ---
MAX_ORG_NAME_LENGTH = 100
MIN_ORG_NAME_LENGTH = 2
MAX_EMAIL_LENGTH = 254
MAX_PASSWORD_LENGTH = 128
MIN_PASSWORD_LENGTH = 12
MAX_SUBJECT_LENGTH = 200
MAX_BODY_LENGTH = 50000
MAX_TASKS_PER_PAGE = 100
MAX_SYNC_REQUESTS_PER_HOUR = 10
MAX_EMAIL_PROCESS_PER_MINUTE = 30

# --- Pydantic Models with Validation ---

class OrgCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    owner_email: EmailStr
    owner_password: str = Field(..., min_length=12, max_length=128)
    
    @field_validator('name')
    @classmethod
    def validate_name(cls, v: str) -> str:
        v = v.strip()
        if not re.match(r'^[\w\s\-\.\u0105\u0107\u0119\u0142\u0144\u00f3\u015b\u017a\u017c\u0104\u0106\u0118\u0141\u0143\u00d3\u015a\u0179\u017b]+$', v, re.UNICODE):
            raise ValueError('Nazwa organizacji może zawierać tylko litery, cyfry, spacje, myślniki i kropki')
        return v
    
    @field_validator('owner_password')
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 12:
            raise ValueError('Hasło musi mieć co najmniej 12 znaków')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Hasło musi zawierać co najmniej jedną wielką literę')
        if not re.search(r'[a-z]', v):
            raise ValueError('Hasło musi zawierać co najmniej jedną małą literę')
        if not re.search(r'\d', v):
            raise ValueError('Hasło musi zawierać co najmniej jedną cyfrę')
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', v):
            raise ValueError('Hasło musi zawierać co najmniej jeden znak specjalny')
        return v

class OrgResponse(BaseModel):
    id: str
    name: str
    created_at: datetime
    subscription_status: str
    plan_name: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int

class EmailInput(BaseModel):
    sender: EmailStr
    subject: str = Field(..., min_length=1, max_length=200)
    body_content: str = Field(..., min_length=1, max_length=50000)
    
    @field_validator('subject', 'body_content')
    @classmethod
    def sanitize(cls, v: str) -> str:
        return sanitize_html(v.strip())

class ExtractionResponse(BaseModel):
    category: str
    summary: str
    extracted_fields: dict
    suggested_reply: str

class EmailConnectRequest(BaseModel):
    provider: str = Field(..., pattern="^(gmail|microsoft|imap)$")
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

class EmailConnectResponse(BaseModel):
    status: str
    provider: str

class SyncResponse(BaseModel):
    processed: int
    emails_found: int

class TaskResponse(BaseModel):
    id: str
    subject: str
    snippet: str
    category: Optional[str]
    summary: Optional[str]
    extracted: dict
    draft_reply: Optional[str]
    status: str
    created_at: datetime

class TaskAction(BaseModel):
    action: str = Field(..., pattern="^(approve|reject|edit_reply)$")
    reply_text: Optional[str] = Field(None, max_length=50000)
    
    @field_validator('reply_text')
    @classmethod
    def sanitize_reply(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return sanitize_html(v.strip())
        return v

class TaskActionResponse(BaseModel):
    status: str
    task_status: str

class StatsResponse(BaseModel):
    total_processed: int
    pending_approval: int
    approved_sent: int
    time_saved_hours: float

class SyncResponse(BaseModel):
    processed: int
    emails_found: int

# --- Security Helpers ---

async def get_current_org(
    request: Request,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
) -> Organization:
    """Extract and validate JWT token, return organization."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Brak tokenu autoryzacji")
    
    token = authorization[7:]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Nieważny lub wygasły token")
    
    org_id = payload.get("org_id")
    user_id = payload.get("user_id")
    if not org_id or not user_id:
        raise HTTPException(status_code=401, detail="Nieprawidłowy token")
    
    org = db.query(Organization).filter(Organization.id == uuid.UUID(org_id)).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    user = db.query(User).filter(User.id == uuid.UUID(user_id), User.organization_id == org.id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=403, detail="Użytkownik nieaktywny lub nie należy do organizacji")
    
    return org

def require_subscription(org: Organization) -> Subscription:
    """Check if organization has active subscription."""
    sub = org.subscription
    if not sub or sub.status not in [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]:
        raise HTTPException(status_code=402, detail="Wymagana aktywna subskrypcja")
    if sub.current_period_end and sub.current_period_end < datetime.now(timezone.utc):
        sub.status = SubscriptionStatus.PAST_DUE
        raise HTTPException(status_code=402, detail="Subskrypcja wygasła")
    return sub

# --- Routes ---

@router.post("/auth/register", response_model=OrgResponse, status_code=status.HTTP_201_CREATED)
async def create_organization(request: Request, data: OrgCreate, db: Session = Depends(get_db)):
    """Rejestracja nowej firmy (organizacji) z kontem właściciela."""
    email = data.owner_email.lower().strip()
    
    existing = db.query(User).filter(User.email == data.owner_email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email już zarejestrowany")
    
    validate_password_strength(data.owner_password)
    
    org_name = data.name.strip()
    org = Organization(name=org_name)
    db.add(org)
    db.flush()
    
    pwd_hash = bcrypt.hashpw(data.owner_password.encode(), bcrypt.gensalt()).decode()
    
    user = User(
        email=data.owner_email.lower(),
        password_hash=pwd_hash,
        organization_id=org.id,
        is_active=True,
        role="owner"
    )
    db.add(user)
    
    from dateutil.relativedelta import relativedelta
    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.TRIALING,
        plan_name="starter",
        current_period_end=datetime.now(timezone.utc) + relativedelta(months=1)
    )
    db.add(sub)
    
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email już zarejestrowany")
    
    db.refresh(org)
    
    access_token = create_access_token({"org_id": str(org.id), "user_id": str(user.id)})
    
    return OrgResponse(
        id=str(org.id),
        name=org.name,
        created_at=org.created_at,
        subscription_status=sub.status.value,
        plan_name=sub.plan_name
    )

@router.post("/auth/login")
async def login(request: Request, data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user or not bcrypt.checkpw(data.password.encode(), user.password_hash.encode()):
        await asyncio.sleep(1)  # Slow down brute force
        raise HTTPException(status_code=401, detail="Nieprawidłowy email lub hasło")
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Konto zdezaktywowane")
    
    user.last_login = datetime.now(timezone.utc)
    db.commit()
    
    access_token = create_access_token({"org_id": str(user.organization_id), "user_id": str(user.id)})
    
    return {"access_token": access_token, "token_type": "bearer", "expires_in": 3600}

@router.post("/auth/refresh")
async def refresh_token(current_org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.organization_id == current_org.id, User.role == "owner").first()
    if not user:
        raise HTTPException(status_code=404, detail="Nie znaleziono właściciela")
    
    access_token = create_access_token({"org_id": str(current_org.id), "user_id": str(user.id)})
    return {"access_token": access_token, "token_type": "bearer", "expires_in": 3600}

@router.post("/process-email", response_model=ExtractionResponse)
async def process_incoming_email(
    request: Request,
    data: EmailInput, 
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    """Endpoint do przetwarzania wiadomości e-mail przez AI."""
    sub = require_subscription(current_org)
    
    if len(data.body_content) > 50000:
        raise HTTPException(status_code=413, detail="Treść wiadomości zbyt długa (max 50000 znaków)")
    
    try:
        result = await process_email_with_ai(data.sender, data.subject, data.body_content)
        
        task = ProcessedTask(
            organization_id=current_org.id,
            source_subject=data.subject,
            source_snippet=data.body_content[:500],
            extracted_data=result,
            status=TaskStatus.PENDING_APPROVAL,
            draft_reply=result.get("suggested_reply")
        )
        db.add(task)
        db.commit()
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail="Błąd przetwarzania wiadomości")

@router.post("/organizations/{org_id}/email-connection")
async def connect_email(
    org_id: uuid.UUID,
    data: EmailConnectRequest,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    if current_org.id != org_id:
        raise HTTPException(status_code=403, detail="Brak dostępu do tej organizacji")
    
    require_subscription(current_org)
    
    if data.provider not in ["gmail", "microsoft", "imap"]:
        raise HTTPException(status_code=400, detail="Nieobsługiwany provider")
    
    token_data = f"{data.email}:{data.password}"
    encrypted = encrypt_token(token_data)
    
    conn = db.query(EmailConnection).filter(EmailConnection.organization_id == org_id).first()
    if conn:
        conn.encrypted_token = encrypt_token(f"{data.email}:{data.password}")
        conn.provider = data.provider
        conn.is_active = True
    else:
        conn = EmailConnection(
            organization_id=org_id,
            provider=data.provider,
            encrypted_token=encrypt_token(f"{data.email}:{data.password}"),
            is_active=True
        )
        db.add(conn)
    
    db.commit()
    return {"status": "connected", "provider": data.provider}

@router.delete("/organizations/{org_id}/email-connection")
async def disconnect_email(
    org_id: uuid.UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    if current_org.id != org_id:
        raise HTTPException(status_code=403, detail="Brak dostępu")
    
    conn = db.query(EmailConnection).filter(EmailConnection.organization_id == org_id).first()
    if conn:
        conn.is_active = False
        conn.encrypted_token = None
        conn.updated_at = datetime.now(timezone.utc)
        db.commit()
    
    return {"status": "disconnected"}

@router.post("/organizations/{org_id}/sync-emails")
async def sync_emails(
    org_id: uuid.UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    if current_org.id != org_id:
        raise HTTPException(status_code=403, detail="Brak dostępu")
    
    require_subscription(current_org)
    
    result = await fetch_and_process_emails(org_id, db, process_email_with_ai)
    return {"processed": result.get("processed", 0), "emails_found": result.get("emails_found", 0)}

@router.get("/organizations/{org_id}/tasks")
async def get_tasks(
    org_id: uuid.UUID,
    status_filter: Optional[str] = None,
    page: int = 1,
    per_page: int = 20,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    if current_org.id != org_id:
        raise HTTPException(status_code=403, detail="Brak dostępu")
    
    per_page = min(max(per_page, 1), 100)
    offset = (max(page, 1) - 1) * min(max(20, 1), 100)
    
    query = db.query(ProcessedTask).filter(ProcessedTask.organization_id == org_id)
    if status_filter:
        try:
            status_enum = TaskStatus(status_filter)
            query = query.filter(ProcessedTask.status == status_enum)
        except ValueError:
            raise HTTPException(status_code=400, detail="Nieprawidłowy status")
    
    tasks = query.order_by(ProcessedTask.created_at.desc()).offset(offset).limit(min(max(20, 1), 100)).all()
    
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

@router.post("/tasks/{task_id}/action")
async def task_action(
    task_id: uuid.UUID,
    data: TaskAction,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    task = db.query(ProcessedTask).filter(
        ProcessedTask.id == task_id,
        ProcessedTask.organization_id == current_org.id
    ).first()
    
    if not task:
        raise HTTPException(status_code=404, detail="Zadanie nie znalezione")
    
    if task.status != TaskStatus.PENDING_APPROVAL:
        raise HTTPException(status_code=400, detail="Zadanie już przetworzone")
    
    if data.action == "approve":
        task.status = TaskStatus.APPROVED
        task.approved_at = datetime.now(timezone.utc)
    elif data.action == "reject":
        task.status = TaskStatus.REJECTED
        task.rejected_at = datetime.now(timezone.utc)
    elif data.action == "edit_reply" and data.reply_text:
        task.draft_reply = sanitize_html(data.reply_text.strip())
        task.updated_at = datetime.now(timezone.utc)
    else:
        raise HTTPException(status_code=400, detail="Nieprawidłowa akcja")
    
    db.commit()
    return {"status": "ok", "task_status": task.status.value}

@router.get("/organizations/{org_id}/stats")
async def get_stats(
    org_id: uuid.UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db)
):
    if current_org.id != org_id:
        raise HTTPException(status_code=403, detail="Brak dostępu")
    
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
        "time_saved_hours": round(total * 0.15, 1)
    }
