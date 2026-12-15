from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.core.database import Base, engine
from app.api import routes
from app.api.billing import router as billing_router
from app.api.settings import router as settings_router
from app.api.ksef import router as ksef_router

settings = get_settings()

app = FastAPI(
    title="Vero Backoffice AI API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes.router)
app.include_router(billing_router)
app.include_router(settings_router)
app.include_router(ksef_router)

@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "vero-backoffice-api"}
