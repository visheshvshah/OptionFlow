import logging
import os

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from routers import analyse_routes, auth_routes, history_routes, stock_routes
from database import engine
from models import Base

# Create database tables if they don't exist
Base.metadata.create_all(bind=engine)

# ──────────────────────────────────────────────
# Logging configuration
# ──────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("optionflow")

# ──────────────────────────────────────────────
# App factory
# ──────────────────────────────────────────────
app = FastAPI(
    title="OptionFlow API",
    description="Option pricing engine using Black-Scholes, Crank-Nicolson FD, and Monte Carlo methods.",
    version="1.0.0",
)

# Register rate-limit exceeded handler
app.state.limiter = auth_routes.limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ──────────────────────────────────────────────
# CORS — env-driven, scoped to actual frontend origin(s)
# ──────────────────────────────────────────────
ALLOWED_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://localhost:3000"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in ALLOWED_ORIGINS],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# ──────────────────────────────────────────────
# Security headers middleware (defense-in-depth)
# ──────────────────────────────────────────────
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if os.getenv("ENVIRONMENT", "development") == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


# ──────────────────────────────────────────────
# Routers
# ──────────────────────────────────────────────
app.include_router(auth_routes.router)
app.include_router(stock_routes.router)
app.include_router(analyse_routes.router)
app.include_router(history_routes.router)


# ──────────────────────────────────────────────
# Startup event — create tables
# ──────────────────────────────────────────────
@app.on_event("startup")
async def startup_event():
    from database import engine
    from models import Base

    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created/verified")
    logger.info("OptionFlow backend started — CORS origins: %s", ALLOWED_ORIGINS)


# ──────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────
@app.get("/")
def read_root():
    return {"status": "ok", "service": "OptionFlow API", "version": "1.0.0"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}