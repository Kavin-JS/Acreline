import hashlib
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import COOKIE, current_user, get_session
from ..models import AuditLog, AuthToken, User, UserSession, now
from ..schemas import EmailIn, LoginIn, RegisterIn, ResetIn, TokenIn
from ..security import (DUMMY_HASH, aware, decrypt_secret, hash_password, hash_token, new_token,
                        client_ip, rate_limit, verify_password, verify_totp)
from ..services.applications import audit
from ..services.emails import E, button, layout, queue_email
from ..services.serializers import user_out

router = APIRouter(prefix="/auth", tags=["auth"])


def _dev_log(msg: str) -> None:
    """Local development only: explain why a login failed. Never shown to the browser."""
    if not settings.is_prod:
        print(f"[auth:dev] {msg}")


def _issue_token(db: Session, user: User, purpose: str, hours: int) -> str:
    raw = new_token()
    db.add(AuthToken(user_id=user.id, purpose=purpose, token_hash=hash_token(raw),
                     expires_at=now() + timedelta(hours=hours)))
    return raw


def _send_verification(db: Session, user: User) -> None:
    raw = _issue_token(db, user, "verify_email", 48)
    body = (f"<p>Hello {E(user.full_name)},</p><p>Please confirm your email address to finish creating your account.</p>"
            + button(f"{settings.frontend_url}/verify-email?token={raw}", "Verify email"))
    queue_email(db, user.email, "Verify your email address", layout("Verify your email", body), "verify_email")


def _use_token(db: Session, raw: str, purpose: str) -> User:
    t = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_token(raw), AuthToken.purpose == purpose))
    if not t or t.used_at or aware(t.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(400, "This link is invalid or has expired. Request a new one")
    t.used_at = now()
    return db.get(User, t.user_id)


REGISTER_REPLY = {"message": "Check your email. If this address can be registered, we have sent a link to finish creating the account."}


@router.post("/register", status_code=201)
def register(data: RegisterIn, request: Request, db: Session = Depends(get_db)):
    """The reply is identical whether or not the address already has an account, so this form cannot be used to
    discover who is registered. An existing owner of the address is told by email instead."""
    rate_limit(request, "register", 10, 3600)
    email = data.email.lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        hash_password(data.password)  # spend the same time as a real sign-up, so timing gives nothing away
        if not existing.email_verified:
            _send_verification(db, existing)
        else:
            body = ("<p>Someone, hopefully you, tried to create an account with this email address, but you already have one.</p>"
                    + button(f"{settings.frontend_url}/login", "Log in")
                    + f'<p>Forgotten your password? <a href="{E(settings.frontend_url)}/forgot-password">Reset it here</a>.</p>')
            queue_email(db, existing.email, "You already have an account", layout("You already have an account", body), "already_registered")
        audit(db, existing, "user.register_duplicate", "user", existing.id)
        db.commit()
        return REGISTER_REPLY
    user = User(full_name=data.full_name, email=email, phone=data.phone,
                password_hash=hash_password(data.password), consent_at=now())
    db.add(user)
    db.flush()
    _send_verification(db, user)
    audit(db, user, "user.registered", "user", user.id)
    db.commit()
    return REGISTER_REPLY


@router.post("/verify-email")
def verify_email(data: TokenIn, db: Session = Depends(get_db)):
    user = _use_token(db, data.token, "verify_email")
    user.email_verified = True
    db.commit()
    return {"message": "Email verified. You can now log in."}


@router.post("/resend-verification")
def resend(data: EmailIn, request: Request, db: Session = Depends(get_db)):
    rate_limit(request, "resend", 5, 3600, data.email.lower())
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user and not user.email_verified:
        _send_verification(db, user)
        db.commit()
    return {"message": "If that account needs verification, a new email is on its way."}


def _key(email: str) -> str:
    return hashlib.sha256(email.encode()).hexdigest()[:32]


def _ip(request: Request) -> str:
    return client_ip(request)


def _ipk(ip: str) -> str:
    return hashlib.sha256(ip.encode()).hexdigest()[:12]


def _hint(email: str) -> str:
    name, _, domain = email.partition("@")
    return f"{name[:2]}***@{domain}"


def _record(db: Session, action: str, email: str, request: Request, actor: User | None = None, meta: dict | None = None) -> None:
    ip = _ip(request)
    db.add(AuditLog(actor_id=actor.id if actor else None, action=action, resource_type="login",
                    resource_id=f"{_key(email)}:{_ipk(ip)}",
                    meta={"ip": ip, "agent": (request.headers.get("user-agent") or "")[:120], "hint": _hint(email), **(meta or {})}))


def _failures(db: Session, email: str, minutes: int, ip: str | None = None) -> int:
    """Failed sign-ins since the last success, inside the window. With an ip, only that network is counted;
    without one, every network is. Stored in the database, so it survives restarts and several instances."""
    key, since = _key(email), now() - timedelta(minutes=minutes)
    match = AuditLog.resource_id == f"{key}:{_ipk(ip)}" if ip else AuditLog.resource_id.like(f"{key}:%")
    last_ok = db.scalar(select(func.max(AuditLog.created_at)).where(AuditLog.action == "login.success", match))
    q = select(func.count(AuditLog.id)).where(AuditLog.action == "login.failed", match, AuditLog.created_at >= since)
    if last_ok is not None:
        q = q.where(AuditLog.created_at > last_ok)
    return db.scalar(q) or 0


def _guard(db: Session, email: str, request: Request, attempts: int, minutes: int, ceiling: int) -> None:
    """Lock a network after `attempts` failures, so a stranger cannot lock the real owner out from the owner's own
    network. A distributed attack (many networks) still trips the all-networks `ceiling`."""
    if _failures(db, email, minutes, _ip(request)) >= attempts or _failures(db, email, minutes) >= ceiling:
        raise HTTPException(429, "Too many failed attempts. Sign-in is temporarily locked. Try again later.")


def _start_session(db: Session, response: Response, user: User, hours: int) -> str:
    raw, csrf = new_token(), new_token()
    db.add(UserSession(user_id=user.id, token_hash=hash_token(raw), csrf_token=csrf, expires_at=now() + timedelta(hours=hours)))
    response.set_cookie(COOKIE, raw, httponly=True, secure=settings.is_prod, samesite=settings.cookie_samesite,
                        max_age=hours * 3600, domain=settings.cookie_domain, path="/")
    return csrf


def _alert_owner(db: Session, subject: str, intro: str, request: Request) -> None:
    body = (f"<p>{E(intro)}</p><p>Time (UTC): {E(now().strftime('%d %b %Y, %H:%M'))}<br>Network address: {E(_ip(request))}<br>"
            f"Device: {E((request.headers.get('user-agent') or 'unknown')[:120])}</p>"
            "<p>If this was not you, change your password and authenticator app and tell your developer straight away.</p>")
    queue_email(db, settings.admin_notification_email, subject, layout(subject, body), "security_alert")


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """Sign-in for applicants. Staff accounts cannot sign in here: they use /auth/admin/login."""
    email = data.email.lower()
    rate_limit(request, "login", 10, 900, email)
    _guard(db, email, request, 8, 15, settings.login_global_ceiling * 2)
    user = db.scalar(select(User).where(User.email == email))
    if user and user.role == "ADMIN":
        if not settings.is_prod:
            raise HTTPException(401, "Administrator accounts sign in at /admin/login, not here.")
        user = None  # in production an admin looks exactly like an unknown account
    ok = verify_password(user.password_hash if user else DUMMY_HASH, data.password)
    if not user or not ok or not user.is_active:
        _dev_log(f"login rejected for {email}: " + ("no such account" if not user else "wrong password" if not ok else "account deactivated"))
        _record(db, "login.failed", email, request); db.commit()
        raise HTTPException(401, "Incorrect email or password")
    if not user.email_verified:
        raise HTTPException(403, detail={"code": "email_not_verified", "message": "Verify your email before logging in"})
    csrf = _start_session(db, response, user, settings.session_hours)
    _record(db, "login.success", email, request, actor=user)
    db.commit()
    return {"user": user_out(user), "csrf_token": csrf}


@router.post("/admin/login")
def admin_login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """Staff sign-in: password plus authenticator code, tighter limits, optional network allowlist, owner alerts."""
    email = data.email.lower()
    allow = settings.admin_ips()
    if allow and _ip(request) not in allow:
        _record(db, "admin.ip_blocked", email, request); db.commit()
        raise HTTPException(403, "Not available from this network.")
    rate_limit(request, "admin-login", 10, 900, email)
    _guard(db, email, request, settings.login_lockout_attempts, settings.login_lockout_minutes, settings.login_global_ceiling)
    user = db.scalar(select(User).where(User.email == email, User.role == "ADMIN"))
    ok = verify_password(user.password_hash if user else DUMMY_HASH, data.password)

    def fail(reason: str) -> HTTPException:
        _dev_log(f"admin login rejected for {email}: {reason}")
        _record(db, "login.failed", email, request, meta={"admin": True}); db.flush()
        if user and _failures(db, email, settings.login_lockout_minutes, _ip(request)) == settings.login_lockout_attempts:
            _alert_owner(db, "Admin account locked", "Staff sign-in was locked for one network after repeated failed attempts.", request)
        if user and _failures(db, email, settings.login_lockout_minutes) == settings.login_global_ceiling:
            _alert_owner(db, "Admin account under attack", "Many failed staff sign-ins from different networks. Sign-in is locked for everyone for now.", request)
        db.commit()
        return HTTPException(401, "Incorrect email, password or code")

    if not user or not ok or not user.is_active:
        raise fail("no such admin, wrong password or deactivated")
    mfa_ready = bool(user.mfa_enabled and user.mfa_secret_enc)
    if not mfa_ready and settings.is_prod:
        raise HTTPException(403, "Admin accounts require MFA. Run the create_admin script to set it up")
    if mfa_ready:
        if not data.mfa_code:
            raise HTTPException(401, detail={"code": "mfa_required", "message": "Enter your authenticator code"})
        if not verify_totp(decrypt_secret(user.mfa_secret_enc), data.mfa_code):
            raise fail("authenticator code wrong or expired (check your computer clock)")
    csrf = _start_session(db, response, user, settings.admin_session_hours)
    _record(db, "login.success", email, request, actor=user, meta={"admin": True})
    _alert_owner(db, "Admin sign-in", "The administrator account just signed in.", request)
    db.commit()
    return {"user": user_out(user), "csrf_token": csrf}


@router.post("/logout")
def logout(response: Response, s: UserSession = Depends(get_session), db: Session = Depends(get_db)):
    s.revoked_at = now()
    db.commit()
    response.delete_cookie(COOKIE, path="/", domain=settings.cookie_domain)
    return {"message": "Logged out"}


@router.get("/me")
def me(s: UserSession = Depends(get_session), user: User = Depends(current_user)):
    return {"user": user_out(user), "csrf_token": s.csrf_token}


@router.post("/forgot-password")
def forgot(data: EmailIn, request: Request, db: Session = Depends(get_db)):
    rate_limit(request, "forgot", 5, 3600, data.email.lower())
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user and user.is_active:
        raw = _issue_token(db, user, "reset_password", 1)
        body = ("<p>Use the button below to choose a new password. The link works once and expires in one hour.</p>"
                + button(f"{settings.frontend_url}/reset-password?token={raw}", "Reset password"))
        queue_email(db, user.email, "Reset your password", layout("Reset your password", body), "reset_password")
        db.commit()
    return {"message": "If an account exists for that email, a reset link is on its way."}


@router.post("/reset-password")
def reset(data: ResetIn, db: Session = Depends(get_db)):
    user = _use_token(db, data.token, "reset_password")
    user.password_hash = hash_password(data.password)
    db.execute(update(AuthToken).where(AuthToken.user_id == user.id, AuthToken.purpose == "reset_password",
                                       AuthToken.used_at.is_(None)).values(used_at=now()))
    db.execute(update(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
               .values(revoked_at=now()))
    audit(db, user, "user.password_reset", "user", user.id)
    db.commit()
    return {"message": "Password updated. Please log in."}
