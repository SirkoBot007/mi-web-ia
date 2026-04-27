"""FastAPI application for PropNex Real Estate CRM."""
import sys
from pathlib import Path

_APP_ROOT = Path(__file__).resolve().parent.parent
if str(_APP_ROOT) not in sys.path:
    sys.path.insert(0, str(_APP_ROOT))

import logging

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pythonjsonlogger.json import JsonFormatter as _JsonFormatter
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.config import settings
from backend.database import ensure_indexes
from backend.middleware.body_limit import BodySizeLimitMiddleware
from backend.middleware.logging import RequestIDFilter, RequestIDMiddleware
from backend.rate_limit import limiter
from backend.routes import auth
from backend.routes import properties, leads, pipeline, tasks, activities, ai_routes, public, users, dashboard
from backend.routes import admin as admin_routes
from backend.routes import integrations
from backend.routes import workflows
from backend.routes import custom_fields
from backend.routes import workspace as workspace_routes
from backend.routes import feeds as feeds_routes
from backend.routes import password_reset as password_reset_routes

_handler = logging.StreamHandler()
_handler.setFormatter(
    _JsonFormatter(
        fmt="%(asctime)s %(levelname)s %(name)s %(message)s %(request_id)s",
        rename_fields={"asctime": "timestamp", "levelname": "level"},
    )
)
_handler.addFilter(RequestIDFilter())
logging.root.handlers.clear()
logging.root.addHandler(_handler)
logging.root.setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await ensure_indexes()
    yield


app = FastAPI(title="PropNex CRM API", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(RequestIDMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

app.include_router(auth.router)
app.include_router(properties.router)
app.include_router(leads.router)
app.include_router(pipeline.router)
app.include_router(tasks.router)
app.include_router(activities.router)
app.include_router(ai_routes.router)
app.include_router(public.router)
app.include_router(users.router)
app.include_router(dashboard.router)
app.include_router(admin_routes.router)
app.include_router(integrations.router)
app.include_router(workflows.router)
app.include_router(custom_fields.router)
app.include_router(workspace_routes.router)
app.include_router(feeds_routes.router)
app.include_router(password_reset_routes.router)


@app.get("/api/health")
async def health():
    return {"status": "healthy", "app": "PropNex CRM"}
