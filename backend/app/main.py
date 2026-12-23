from contextlib import asynccontextmanager
import logging
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api import alerts, auth, competitors, dashboard, mentions, reports, sentiment, settings as settings_api
from app.core.config import settings
from app.database.migrations import run_migrations
from app.database.session import SessionLocal
from app.services.demo_data import ensure_initial_demo_user

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("socrep")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting SocRep API server (%s)...", settings.APP_ENV)
    run_migrations()
    db = SessionLocal()
    try:
        ensure_initial_demo_user(db)
        logger.info("Demo account check complete (demo@socrep.app / socrep123).")
    except Exception as exc:
        logger.exception("Failed during demo user initialization: %s", exc)
    finally:
        db.close()
    yield
    logger.info("Shutting down SocRep API server...")


app = FastAPI(
    title="SocRep API",
    description=(
        "REST API for **SocRep — Social Media Reputation Monitoring & Analytics Platform**.\n\n"
        "Features JWT authentication, TextBlob sentiment analysis, CSV import, automated crisis alerts, "
        "competitor benchmarking, modular official social API connectors, and PDF/CSV report generation."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info("%s %s -> %d (%.1f ms)", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred."},
    )


# Register routers under /api prefix
prefix = settings.API_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(dashboard.router, prefix=prefix)
app.include_router(mentions.router, prefix=prefix)
app.include_router(sentiment.router, prefix=prefix)
app.include_router(competitors.router, prefix=prefix)
app.include_router(alerts.router, prefix=prefix)
app.include_router(reports.router, prefix=prefix)
app.include_router(settings_api.router, prefix=prefix)


@app.get("/")
def root():
    return {
        "service": "SocRep API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": f"{prefix}/health",
    }


@app.get(f"{prefix}/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "sentiment_engine": "TextBlob",
    }
