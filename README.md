# Vero Backoffice AI - Automatyzacja Back-Office

Platforma SaaS do automatycznej obsługi poczty e-mail, ekstrakcji danych z faktur, zapytań ofertowych i zamówień z Human-in-the-loop.

## 🚀 Funkcje

- **Automatyczne pobieranie e-maili** - IMAP (Gmail, Outlook, Microsoft 365, custom)
- **AI Processing** - Kategoryzacja, ekstrakcja danych, generowanie odpowiedzi (OpenAI/Anthropic)
- **Bezpieczeństwo** - Szyfrowanie tokenów AES-256, multi-tenancy, zero dostępu do promptów
- **Human-in-the-loop** - Kolejka zadań do zatwierdzenia, edycja szkiców odpowiedzi
- **Subskrypcje Stripe** - 3 plany (Starter/Pro/Enterprise) z webhookami
- **Dashboard Next.js** - Nowoczesny UI z statystykami i zarządzaniem

## 🏗️ Architektura

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Frontend   │────▶│   Backend   │────▶│  Database   │
│  (Next.js)  │     │  (FastAPI)  │     │ (PostgreSQL)│
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                    ┌──────▼──────┐     ┌─────────────┐
                    │   Redis     │◀───▶│   Celery    │
                    │  (Queue)    │     │  (Workers)  │
                    └─────────────┘     └─────────────┘
                           │
                    ┌──────▼──────┐
                    │   Stripe    │
                    │ (Billing)   │
                    └─────────────┘
```

## 📦 Stack Technologiczny

| Komponent | Technologia |
|-----------|-------------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Zustand |
| Backend | FastAPI, SQLAlchemy, Pydantic v2 |
| Database | PostgreSQL 16, Prisma-like models |
| Queue | Redis + Celery (worker + beat scheduler) |
| AI | OpenAI GPT-4o-mini / Anthropic Claude |
| Billing | Stripe (Subscriptions + Webhooks + Portal) |
| Security | Fernet encryption, OAuth2 ready, JWT auth |
| Deploy | Docker Compose, GitHub Actions CI/CD |

## 🚀 Szybki Start (Lokalnie)

### Wymagania
- Docker & Docker Compose
- Git
- (Opcjonalnie) Python 3.11+, Node.js 20+ do dev bez Dockera

### 1. Klonuj i skonfiguruj
```bash
git clone https://github.com/vero13biznes-lgtm/vero-backoffice-saas.git
cd vero-backoffice-saas
cp .env.example .env
# Edytuj .env - wpisz swoje klucze API (OpenAI, Stripe, itp.)
```

### 2. Uruchom przez Docker Compose
```bash
docker-compose up -d --build
```

Usługi dostępne na:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Docs (Swagger)**: http://localhost:8000/docs
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379

### 3. Zarejestruj się
1. Otwórz http://localhost:3000
2. Kliknij "Zacznij za darmo" → `/register`
3. Wypełnij formularz (14-dniowy trial, brak karty)
4. Zaloguj się na `/dashboard`

### 4. Połącz skrzynkę e-mail
1. W dashboardzie przejdź do zakładki **Połączenie e-mail**
2. Wybierz providera (Gmail/Outlook/IMAP)
3. Wpisz email i **hasło aplikacji** (App Password - nie hasło do konta!)
4. Kliknij "Połącz skrzynkę"
5. System co 5 minut będzie sprawdzał nowe wiadomości

## 🔧 Konfiguracja Kluczy

### OpenAI / Anthropic
```env
AI_PROVIDER=openai          # lub anthropic
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
```

### Stripe
1. Stwórz konto na stripe.com
2. Utwórz 3 produkty z cenami miesięcznymi:
   - Starter (99 PLN) → `price_xxx`
   - Pro (299 PLN) → `price_xxx`
   - Enterprise (799 PLN) → `price_xxx`
3. Dodaj webhook endpoint: `https://twoja-domena.pl/api/v1/billing/webhook`
   - Eventy: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
4. Wpisz klucze do `.env`

### Gmail / Microsoft 365 (App Passwords)
**Gmail:**
1. Włącz weryfikację 2-etapową
2. Bezpieczeństwo → Hasła aplikacji → Utwórz "Vero Backoffice"
3. Użyj wygenerowanego hasła (16 znaków) w polu "Hasło"

**Outlook/Microsoft 365:**
1. Konto Microsoft → Bezpieczeństwo → Zaawansowane opcje zabezpieczeń
2. Hasła aplikacji → Utwórz nowe
3. Użyj wygenerowanego hasła

## 📁 Struktura Projektu

```
vero-backoffice-saas/
├── backend/
│   ├── app/
│   │   ├── api/           # Endpointy FastAPI
│   │   │   ├── routes.py  # Organizacje, zadania, email
│   │   │   ├── billing.py # Stripe checkout, webhook, portal
│   │   │   └── settings.py# Reguły automatyzacji
│   │   ├── core/          # Config, DB, Security, Models
│   │   ├── services/      # AI Processor, Email Fetcher
│   │   └── workers/       # Celery tasks (email processing)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/           # Next.js App Router pages
│   │   │   ├── page.tsx           # Landing page
│   │   │   ├── register/page.tsx  # Rejestracja
│   │   │   ├── login/page.tsx     # Logowanie
│   │   │   └── dashboard/page.tsx # Dashboard użytkownika
│   │   ├── components/    # UI Components
│   │   └── lib/           # API client, Store (Zustand)
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── .github/workflows/ci-cd.yml
```

## 🔐 Bezpieczeństwo

- **Prompt Injection Protection** - System prompt zamknięty na backendzie, dane wejściowe w sandboxie
- **Token Encryption** - Fernet (AES-256) dla tokenów OAuth/IMAP
- **Multi-tenancy** - Pełna izolacja danych organizacji (row-level security via org_id)
- **Subscription Gating** - Middleware blokuje processing przy braku aktywnej subskrypcji
- **CORS** - Konfigurowalne dozwolone originy

## 🧪 Testowanie

```bash
# Backend
cd backend
pip install -r requirements.txt
pytest

# Frontend
cd frontend
npm ci
npm run lint
npm run build
```

## 📝 API Endpoints (Główne)

| Metoda | Endpoint | Opis |
|--------|----------|------|
| POST | `/api/v1/organizations` | Rejestracja firmy |
| POST | `/api/v1/organizations/{id}/email-connection` | Podłączenie skrzynki |
| POST | `/api/v1/organizations/{id}/sync-emails` | Ręczna synchronizacja |
| GET | `/api/v1/organizations/{id}/tasks` | Lista zadań (kolejka) |
| POST | `/api/v1/tasks/{id}/action` | Akcja: approve/reject/edit |
| GET | `/api/v1/organizations/{id}/stats` | Statystyki dashboardu |
| POST | `/api/v1/billing/checkout` | Stripe Checkout Session |
| POST | `/api/v1/billing/webhook` | Stripe Webhook |
| POST | `/api/v1/billing/portal` | Stripe Customer Portal |

## 🚢 Wdrożenie Produkcyjne

### Opcja 1: Docker Swarm / Kubernetes
- Użyj obrazów z GHCR (`ghcr.io/vero13biznes-lgtm/vero-backoffice-saas-backend:latest`)
- Skonfiguruj sekrety w orchestratorze
- Ustaw `DEBUG=false`, silne `SECRET_KEY`, `ENCRYPTION_KEY`

### Opcja 2: VPS + Docker Compose
```bash
# Na serwerze
git clone ...
cd vero-backoffice-saas
cp .env.example .env.production
# Edytuj .env.production z produkcyjnymi wartościami
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Opcja 3: Vercel (Frontend) + Railway/Render/Fly.io (Backend)
- Frontend: Vercel (połącz repo, ustaw `NEXT_PUBLIC_API_URL`)
- Backend: Railway/Render/Fly.io (Dockerfile, env vars)
- DB: Neon/PlanetScale (PostgreSQL) + Upstash (Redis)

## 📄 Licencja

MIT License - zobacz [LICENSE](LICENSE)

## 🤝 Wsparcie

- Email: support@vero-backoffice.pl
- Issues: [GitHub Issues](https://github.com/vero13biznes-lgtm/vero-backoffice-saas/issues)

---

**Zbudowane z ❤️ przez zespół Vero Backoffice AI**
