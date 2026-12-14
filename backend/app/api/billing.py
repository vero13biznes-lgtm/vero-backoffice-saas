import stripe
from fastapi import APIRouter, Request, HTTPException, Depends, status
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.database import get_db
from app.core.models import Organization, Subscription, SubscriptionStatus

settings = get_settings()
stripe.api_key = settings.STRIPE_SECRET_KEY

router = APIRouter(prefix="/api/v1/billing", tags=["Billing"])

PLAN_PRICES = {
    "starter": settings.STRIPE_PRICE_STARTER,
    "pro": settings.STRIPE_PRICE_PRO,
    "enterprise": settings.STRIPE_PRICE_ENTERPRISE,
}

class CheckoutRequest(BaseModel):
    org_id: str
    plan: str
    success_url: str
    cancel_url: str

class PortalRequest(BaseModel):
    org_id: str
    return_url: str

from pydantic import BaseModel

@router.post("/checkout")
def create_checkout_session(data: CheckoutRequest, db: Session = Depends(get_db)):
    """Tworzy sesję Stripe Checkout dla subskrypcji."""
    org = db.query(Organization).filter(Organization.id == data.org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organizacja nie znaleziona")
    
    sub = org.subscription
    if not sub:
        raise HTTPException(status_code=400, detail="Brak subskrypcji")
    
    price_id = PLAN_PRICES.get(data.plan)
    if not price_id:
        raise HTTPException(status_code=400, detail="Nieznany plan")
    
    # Utwórz lub pobierz Stripe Customer
    if not sub.stripe_customer_id:
        customer = stripe.Customer.create(
            email=org.users[0].email if org.users else "unknown@example.com",
            metadata={"org_id": str(org.id)}
        )
        sub.stripe_customer_id = customer.id
        db.commit()
    
    session = stripe.checkout.Session.create(
        customer=sub.stripe_customer_id,
        payment_method_types=["card"],
        line_items=[{"price": price_id, "quantity": 1}],
        mode="subscription",
        success_url=data.success_url,
        cancel_url=data.cancel_url,
        metadata={"org_id": str(org.id), "plan": data.plan},
    )
    
    return {"checkout_url": session.url, "session_id": session.id}

@router.post("/portal")
def create_portal_session(data: PortalRequest, db: Session = Depends(get_db)):
    """Tworzy sesję Stripe Customer Portal do zarządzania subskrypcją."""
    org = db.query(Organization).filter(Organization.id == data.org_id).first()
    if not org or not org.subscription or not org.subscription.stripe_customer_id:
        raise HTTPException(status_code=404, detail="Brak klienta Stripe")
    
    session = stripe.billing_portal.Session.create(
        customer=org.subscription.stripe_customer_id,
        return_url=data.return_url,
    )
    
    return {"portal_url": session.url}

@router.post("/webhook")
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    """Obsługuje webhooki Stripe (subskrypcje, płatności)."""
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Webhook error: {str(e)}")
    
    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        org_id = session["metadata"].get("org_id")
        plan = session["metadata"].get("plan")
        
        if org_id:
            sub = db.query(Subscription).filter(Subscription.organization_id == org_id).first()
            if sub:
                sub.stripe_subscription_id = session.get("subscription")
                sub.status = SubscriptionStatus.ACTIVE
                sub.plan_name = plan
                db.commit()
    
    elif event["type"] == "customer.subscription.updated":
        sub_stripe = event["data"]["object"]
        customer_id = sub_stripe["customer"]
        
        sub = db.query(Subscription).filter(Subscription.stripe_customer_id == customer_id).first()
        if sub:
            status_map = {
                "active": SubscriptionStatus.ACTIVE,
                "trialing": SubscriptionStatus.TRIALING,
                "past_due": SubscriptionStatus.PAST_DUE,
                "canceled": SubscriptionStatus.CANCELED,
            }
            sub.status = status_map.get(sub_stripe["status"], SubscriptionStatus.INACTIVE)
            sub.current_period_end = sub_stripe.get("current_period_end")
            db.commit()
    
    elif event["type"] == "customer.subscription.deleted":
        sub_stripe = event["data"]["object"]
        customer_id = sub_stripe["customer"]
        
        sub = db.query(Subscription).filter(Subscription.stripe_customer_id == customer_id).first()
        if sub:
            sub.status = SubscriptionStatus.CANCELED
            sub.stripe_subscription_id = None
            db.commit()
    
    return {"status": "ok"}
