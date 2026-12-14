from celery import shared_task
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.core.models import Organization, Subscription, SubscriptionStatus
from app.services.email_fetcher import fetch_and_process_emails
from app.services.ai_processor import process_email_with_ai

@shared_task(name="app.workers.tasks.process_org_emails")
def process_org_emails(org_id: str):
    """Celery task: przetwarza e-maile dla jednej organizacji."""
    db: Session = SessionLocal()
    try:
        org = db.query(Organization).filter(Organization.id == org_id).first()
        if not org:
            return {"error": "Organizacja nie znaleziona"}
        
        sub = org.subscription
        if not sub or sub.status not in [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]:
            return {"error": "Brak aktywnej subskrypcji", "org_id": org_id}
        
        import asyncio
        result = asyncio.run(fetch_and_process_emails(org_id, db, process_email_with_ai))
        return {"org_id": org_id, **result}
    finally:
        db.close()

@shared_task(name="app.workers.tasks.process_all_organizations")
def process_all_organizations():
    """Celery beat task: uruchamia przetwarzanie dla wszystkich aktywnych organizacji."""
    db: Session = SessionLocal()
    try:
        orgs = db.query(Organization).join(Subscription).filter(
            Subscription.status.in_([SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING])
        ).all()
        
        results = []
        for org in orgs:
            task = process_org_emails.delay(str(org.id))
            results.append({"org_id": str(org.id), "task_id": task.id})
        
        return {"scheduled": len(results), "organizations": results}
    finally:
        db.close()
