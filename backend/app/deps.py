import hmac
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .models import User, UserSession
from .security import aware, client_ip, hash_token

COOKIE = "lp_session"
SAFE = {"GET", "HEAD", "OPTIONS"}


def get_session(request: Request, db: Session = Depends(get_db)) -> UserSession:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Please log in")
    s = db.scalar(select(UserSession).where(UserSession.token_hash == hash_token(token)))
    if not s or s.revoked_at or aware(s.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(401, "Your session has expired. Please log in again")
    if request.method not in SAFE:
        sent = request.headers.get("x-csrf-token", "")
        if not hmac.compare_digest(sent.encode("utf-8", "ignore"), s.csrf_token.encode()):
            raise HTTPException(403, "Invalid request token. Refresh the page and try again")
    return s


def current_user(s: UserSession = Depends(get_session), db: Session = Depends(get_db)) -> User:
    user = db.get(User, s.user_id)
    if not user or not user.is_active:
        raise HTTPException(401, "Please log in")
    return user


def require_admin(request: Request, user: User = Depends(current_user)) -> User:
    if user.role != "ADMIN":
        raise HTTPException(403, "Not allowed")
    allow = settings.admin_ips()
    if allow and client_ip(request) not in allow:
        raise HTTPException(403, "Not available from this network")
    return user
