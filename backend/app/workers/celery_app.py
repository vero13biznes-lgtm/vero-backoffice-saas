from celery import Celery
from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "vero_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.tasks"]
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Europe/Warsaw",
    enable_utc=True,
    task_routes={
        "app.workers.tasks.process_org_emails": {"queue": "email_processing"},
    },
    beat_schedule={
        "process-all-orgs-every-5-minutes": {
            "task": "app.workers.tasks.process_all_organizations",
            "schedule": 300.0,  # 5 minut
        },
    },
)
