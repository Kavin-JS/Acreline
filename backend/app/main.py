import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from . import worker
from .config import settings
from .db import SessionLocal, engine
from .models import Base
from .routers import admin, applications, auth, contact, users


@asynccontextmanager
async def lifespan(app: FastAPI):
    problems = settings.production_problems() if settings.is_prod else []
    if problems:
        raise RuntimeError("Unsafe production configuration:\n- " + "\n- ".join(problems))
    if not settings.is_prod:
        Base.metadata.create_all(engine)  # production uses Alembic migrations
    task = asyncio.create_task(worker.run_forever()) if settings.app_env != "test" else None
    yield
    if task:
        task.cancel()


app = FastAPI(title=settings.app_name, lifespan=lifespan, docs_url=None if settings.is_prod else "/docs",
              redoc_url=None, openapi_url=None if settings.is_prod else "/openapi.json")
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_url], allow_credentials=True,
                   allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Content-Type", "X-CSRF-Token"])


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Referrer-Policy"] = "same-origin"
    resp.headers["Cache-Control"] = resp.headers.get("Cache-Control", "no-store")
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if settings.is_prod:
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        resp.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return resp


for r in (auth.router, users.router, applications.router, admin.router, contact.router):
    app.include_router(r, prefix="/api/v1")


@app.get("/api/v1/health")
def health():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok"}
