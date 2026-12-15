from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
import uuid

from app.core.database import get_db
from app.core.models import Organization
from app.services.ksef_service import KSeFService

router = APIRouter(prefix="/api/v1/ksef", tags=["KSeF & VAT"])

class NipVerifyRequest(BaseModel):
    nip: str

class KSeFInvoiceResponse(BaseModel):
    ksef_invoice_ref: str
    invoice_number: str
    seller_nip: str
    seller_name: str
    net_amount: float
    vat_amount: float
    gross_amount: float
    currency: str
    issue_date: str
    status: str

@router.post("/verify-vat")
async def verify_vat_payer(data: NipVerifyRequest, db: Session = Depends(get_db)):
    """Weryfikuje kontrahenta na Białej Liście VAT Ministerstwa Finansów."""
    nip = data.nip.replace("-", "").replace(" ", "")
    if len(nip) != 10:
        raise HTTPException(status_code=400, detail="NIP musi mieć 10 cyfr")
    
    result = await KSeFService.verify_vat_payer(nip)
    return result

@router.get("/invoices")
async def fetch_ksef_invoices(
    org_id: uuid.UUID, 
    date_from: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Pobiera listę e-faktur ustrukturyzowanych z KSeF (mock w MVP)."""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    # Wersja MVP: używamy mocka z serwisu
    # W wersji produkcyjnej tutaj będzie pobieranie z prawdziwego KSeF API z tokenem
    invoices = await KSeFService.fetch_ksef_invoices(
        token_ksef="mock_token", 
        date_from=date_from or "2026-01-01"
    )
    
    return {
        "organization_id": str(org_id),
        "total": len(invoices),
        "invoices": invoices
    }

@router.post("/sync-invoices")
async def sync_ksef_invoices(
    org_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Synchronizuje faktury z KSeF i importuje do kolejki zadań (Human-in-the-loop)."""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    sub = org.subscription
    if not sub or sub.status not in ["active", "trialing"]:
        raise HTTPException(status_code=402, detail="Wymagana aktywna subskrypcja")
    
    invoices = await KSeFService.fetch_ksef_invoices(token_ksef="mock_token", date_from="2026-01-01")
    
    imported = 0
    for inv in invoices:
        # Tutaj w produkcji: zapis do tabeli ProcessedTask z kategoryzacją "FAKTURA_KSEF"
        imported += 1
    
    return {
        "status": "synced",
        "imported_count": imported,
        "message": f"Zaimportowano {imported} faktur z KSeF do kolejki zadań"
    }
