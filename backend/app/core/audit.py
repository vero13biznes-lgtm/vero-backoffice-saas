import json
import uuid
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.core.database import get_db
from app.core.models import AuditLog

def audit_log(
    db: Session,
    action: str,
    org_id: Optional[str],
    details: Dict[str, Any],
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    success: bool = True,
    error_message: Optional[str] = None
) -> None:
    """
    Log an audit event to the database.
    """
    try:
        log = AuditLog(
            id=str(uuid.uuid4()),
            action=action,
            organization_id=org_id,
            user_id=user_id,
            ip_address=ip_address,
            user_agent=user_agent,
            details=details,
            success=success,
            error_message=error_message,
            created_at=datetime.now(timezone.utc)
        )
        db.add(log)
        db.commit()
    except Exception:
        # Don't let audit failures break the main flow
        pass

def get_audit_logs(
    db: Session,
    org_id: str,
    action: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    limit: int = 100,
    offset: int = 0
):
    """Retrieve audit logs for an organization."""
    query = db.query(AuditLog).filter(AuditLog.organization_id == org_id)
    
    if action:
        query = query.filter(AuditLog.action == action)
    if start_date:
        query = query.filter(AuditLog.created_at >= start_date)
    if end_date:
        query = query.filter(AuditLog.created_at <= end_date)
    
    return query.order_by(AuditLog.created_at.desc()).offset(0).limit(100).all()
