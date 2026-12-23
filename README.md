# SocRep — Social Media Reputation Monitoring & Analytics Platform

**SocRep** is a full-stack, SaaS-style Social Media Reputation Monitoring and Analytics platform built with **React 18 + Vite + Tailwind CSS + Recharts** on the frontend and **Python FastAPI + SQLAlchemy + TextBlob + ReportLab** on the backend.

Designed as a production-style portfolio application, SocRep helps businesses track brand mentions, analyze customer sentiment, detect emerging crises, benchmark competitors, and export executive PDF/CSV reports.

---

## Features

- **Authentication & Multi-Brand Security**: bcrypt password hashing, JWT bearer sessions, user-scoped brands and analytics.
- **Executive Overview Dashboard**: 6 real-time KPI cards with previous-period comparisons, Donut, Area, Multi-line, and Stacked Bar charts via Recharts, plus recent mentions, latest negative reviews, trending keywords, top-performing platforms, discussed topics, and recent alerts.
- **Brand Mention Monitoring**: Search, multi-filter (platform, sentiment, keyword, date range), sort by engagement/polarity/likes/reach, pagination, detail view modal, manual mention entry, and bulk CSV import with automatic TextBlob analysis.
- **Sentiment Analysis Engine (TextBlob)**: Cleans and normalizes text, computes polarity (`-1.0` to `+1.0`) and subjectivity (`0.0` to `1.0`), classifies (`> 0.05` Positive, `< -0.05` Negative, else Neutral), extracts keywords & topics, includes a live interactive tester, and transparently documents baseline lexicon limitations (sarcasm, slang, irony).
- **Social Media Integration Architecture**: Modular connectors for **X (Twitter via Tweepy / API v2)**, **Instagram**, **Facebook**, **YouTube**, and **Pinterest**. Never scrapes or fakes live connections—shows honest connection status and switches seamlessly to CSV upload & labeled Demo Mode when credentials are unavailable.
- **Competitor Analysis**: Add/remove competitors, Share of Voice chart, sentiment benchmark comparison, and clearly labeled sample benchmark table.
- **Automated Alerts & Crisis Monitoring**: Configurable thresholds (negative count, negative share %, volume spike multiplier, watched keyword frequency, repeated negative authors), severity levels (`Low`, `Medium`, `High`, `Critical`), status workflow (`New` → `Investigating` → `Resolved`), and linked mentions.
- **Reports & Exports**: Generates downloadable **PDF reports** (with embedded charts, KPI summary tables, executive insights, and platform breakdowns via ReportLab) and **CSV exports** for Daily, Weekly, Monthly, Sentiment, Platform, and Competitor reports.
- **Pre-Seeded Demo Mode**: Automatically seeds **560+ realistic mentions** across two demo brands (**Velora Skincare** and **Nuvra Audio**) and exports `data/demo_mentions.csv`. Includes a one-click **Reset Demo Data** button in Settings.

---

## Visual Design Identity

- **Palette**: Primary background `#F1C9DC`, Surface `#F8EAF1`, Sidebar `#FBEFF4`, Card `#FFF8FB`, Primary Accent `#D94F87`, Secondary Accent `#E58FAF`, Terracotta `#A94722`, Text `#392B35` / `#8C7584`, Success `#65B89C`, Warning `#E7B66F`, Danger `#D75B70`.
- **Typography**: `Playfair Display` (editorial headings & KPI numerals) + `DM Sans` (clean SaaS body & UI).
- **UI**: Rounded 18–24px cards, subtle borders, soft shadows, responsive desktop-first sidebar with mobile drawer.

---

## Architecture

```
SocRep/
├── frontend/                  # React 18 + Vite + Tailwind + Recharts
│   └── src/
│       ├── components/        # Reusable UI + Recharts visualizations
│       ├── context/           # AuthContext, AppContext, ToastContext
│       ├── layouts/           # DashboardLayout
│       ├── pages/             # 9 complete pages connected to REST APIs
│       ├── services/          # Centralized Axios API client
│       └── utils/             # Formatters & constants
├── backend/                   # Python FastAPI + SQLAlchemy + TextBlob
│   ├── app/
│   │   ├── analytics/         # KPI, trends, platform, sentiment aggregations
│   │   ├── api/               # REST endpoints (auth, dashboard, mentions, etc.)
│   │   ├── core/              # Config, bcrypt/JWT security, auth dependencies
│   │   ├── database/          # SQLAlchemy session (SQLite dev / PostgreSQL prod)
│   │   ├── models/            # 9 relational ORM models with foreign keys
│   │   ├── schemas/           # Pydantic v2 validation schemas
│   │   ├── services/          # TextBlob, Tweepy/OAuth stubs, alerts, PDF/CSV, demo seeder
│   │   └── main.py            # FastAPI entrypoint, CORS, Swagger, logging
│   ├── uploads/
│   ├── generated_reports/
│   └── requirements.txt
├── data/
│   └── demo_mentions.csv      # Generated realistic 560+ mention dataset
├── .env.example
├── .gitignore
└── README.md
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Axios, Recharts, Lucide React |
| Backend | Python, FastAPI, Uvicorn, Pydantic v2, PyJWT, bcrypt, python-multipart |
| Database | SQLAlchemy 2.0 (SQLite for local dev, PostgreSQL for production) |
| NLP / Data | TextBlob, Python CSV pipeline |
| Integrations | Tweepy (official X API v2) + modular OAuth connector interfaces |
| Reporting | ReportLab (PDF charts & tables), CSV export |

---

## Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 1. Environment Configuration
Copy `.env.example` to `.env` in the project root (optional—defaults work out of the box with SQLite and Demo Mode):

```bash
cp .env.example .env
```

### 2. Backend Setup (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API server: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

On first launch, the backend automatically initializes all database tables, seeds the demo workspace (**560+ mentions**), and writes `data/demo_mentions.csv`.

### 3. Frontend Setup (React + Vite)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

- Frontend app: `http://localhost:5173`

---

## Demo Account & Demo Mode

Sign in with the pre-seeded demo account (or click **Try Demo** on the login page):

- **Email**: `demo@socrep.app`
- **Password**: `socrep123`

You can also register a brand-new account with the option to pre-populate demo data. All demo records are clearly badged throughout the UI. To restore fresh demo data, navigate to **Settings → Profile & Brands → Reset Demo Data**.

---

## Key REST API Endpoints

| Group | Method | Endpoint | Description |
|---|---|---|---|
| Auth | POST | `/api/auth/register` | Create account (optional demo seeding) |
| Auth | POST | `/api/auth/login` | Authenticate and receive JWT |
| Auth | GET | `/api/auth/me` | Current user profile |
| Dashboard | GET | `/api/dashboard/summary` | KPIs, deltas, sentiment, keywords, topics, alerts |
| Dashboard | GET | `/api/dashboard/trends` | Daily mention & sentiment time series |
| Dashboard | GET | `/api/dashboard/platforms` | Platform volume, sentiment & engagement |
| Mentions | GET | `/api/mentions` | Paginated, filtered, sorted brand mentions |
| Mentions | POST | `/api/mentions` | Add mention & run TextBlob analysis |
| Mentions | GET / DELETE | `/api/mentions/{id}` | Inspect or delete a mention |
| Mentions | POST | `/api/mentions/import` | Bulk CSV upload & sentiment pipeline |
| Sentiment | GET | `/api/sentiment/summary` | Distribution, histogram, keyword drivers |
| Sentiment | GET | `/api/sentiment/trends` | Sentiment trend series |
| Sentiment | POST | `/api/sentiment/analyze` | Interactive single-text TextBlob analyzer |
| Competitors | GET / POST | `/api/competitors` | List or add competitor brands |
| Competitors | GET | `/api/competitors/compare` | Brand vs competitors & Share of Voice |
| Alerts | GET | `/api/alerts` | List crisis & reputation alerts |
| Alerts | PATCH | `/api/alerts/{id}` | Update status (`New`/`Investigating`/`Resolved`) |
| Alerts | POST | `/api/alerts/check` | Run automated threshold scan |
| Reports | GET | `/api/reports` | List generated reports |
| Reports | POST | `/api/reports/generate` | Generate PDF or CSV report |
| Reports | GET | `/api/reports/{id}/download` | Download generated report file |
| Settings | GET / PATCH | `/api/settings` | Profile, brands, alert thresholds & integrations |
| Demo | POST | `/api/demo/reset` | Reset demo workspace to fresh 560+ mentions |

---

## Switching to PostgreSQL in Production

Set `DATABASE_URL` in `.env`:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/socrep
```

Restart the FastAPI server; SQLAlchemy will connect to PostgreSQL and create the schema automatically.

---

## Screenshots Section

<img width="1917" height="1078" alt="image" src="https://github.com/user-attachments/assets/ef7cc8a3-e8f9-4712-816e-3cdc1088a4d8" />

- Overview Dashboard — 6 KPI cards, rose/plum Recharts suite, topics & alerts
- Brand Mentions — search, filters, pagination, CSV import & detail modal
- Sentiment Analysis — TextBlob distribution, polarity histogram & live tester
- Competitor Analysis — Share of Voice & sentiment comparison charts
- Alerts & Crisis Monitoring — severity badges, status workflow & linked mentions
- Reports & Exports — PDF report preview & CSV download history
- Settings & Integrations — alert thresholds & official API connector statuses

---

## Limitations & Responsible Integration Notes

1. **Sentiment Baseline**: TextBlob is a lexicon-based classifier and may misinterpret sarcasm, slang, irony, or domain-specific idioms.
2. **Official APIs Only**: No scraping or auth bypassing is performed. Real-time social ingestion requires valid developer credentials (e.g. `X_BEARER_TOKEN` for Tweepy / X API v2).
3. **Competitor Benchmarks**: Sample data is used for competitor rows unless backed by authorized datasets.
