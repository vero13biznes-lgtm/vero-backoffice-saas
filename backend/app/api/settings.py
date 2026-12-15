from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.models import Organization, User, AutomationRule
from app.core.security import encrypt_token, decrypt_token

router = APIRouter(prefix="/api/v1/settings", tags=["Settings"])

class AutomationRuleCreate(BaseModel):
    name: str
    trigger_type: str
    prompt_config: str

class AutomationRuleUpdate(BaseModel):
    name: Optional[str] = None
    trigger_type: Optional[str] = None
    prompt_config: Optional[str] = None
    is_active: Optional[bool] = None

@router.get("/organizations/{org_id}/automation-rules")
def list_rules(org_id: uuid.UUID, db: Session = Depends(get_db)):
    rules = db.query(AutomationRule).filter(AutomationRule.organization_id == org_id).all()
    return [{
        "id": str(r.id),
        "name": r.name,
        "trigger_type": r.trigger_type,
        "prompt_config": r.prompt_config,
        "is_active": r.is_active
    } for r in rules]

@router.post("/organizations/{org_id}/automation-rules")
def create_rule(org_id: uuid.UUID, data: AutomationRuleCreate, db: Session = Depends(get_db)):
    rule = AutomationRule(
        organization_id=org_id,
        name=data.name,
        trigger_type=data.trigger_type,
        prompt_config=data.prompt_config,
        is_active=True
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return {"id": str(rule.id), "status": "created"}

@router.patch("/automation-rules/{rule_id}")
def update_rule(rule_id: uuid.UUID, data: AutomationRuleUpdate, db: Session = Depends(get_db)):
    rule = db.query(AutomationRule).filter(AutomationRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Reguła nie znaleziona")
    
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(rule, field, value)
    
    db.commit()
    return {"status": "updated"}

@router.delete("/automation-rules/{rule_id}")
def delete_rule(rule_id: uuid.UUID, db: Session = Depends(get_db)):
    rule = db.query(AutomationRule).filter(AutomationRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Reguła nie znaleziona")
    db.delete(rule)
    db.commit()
    return {"status": "deleted"}
