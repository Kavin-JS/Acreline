import csv
import io
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import require_admin
from ..models import (AdminNote, Application, AuditLog, ContactLog, Document, FollowUp, Property, Referral, User,
                      UserSession, now)
from ..schemas import (STATUSES, ContactIn, DocVerify, FollowUpIn, NoteIn, ReferralIn, ReferralUpdate,
                       StatusUpdate, UserActive)
from ..security import client_ip
from ..services.applications import audit, change_status
from ..services.serializers import detail_out, iso, summary_out
from .applications import serve_document

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])
LIST_LOAD = (selectinload(Application.user), selectinload(Application.property),
             selectinload(Application.sale), selectinload(Application.loan))
FULL_LOAD = LIST_LOAD + (selectinload(Application.documents), selectinload(Application.history),
                         selectinload(Application.notes), selectinload(Application.contacts),
                         selectinload(Application.follow_ups), selectinload(Application.referrals))


def _get(db: Session, app_id: uuid.UUID) -> Application:
    a = db.scalar(select(Application).options(*FULL_LOAD).where(Application.id == app_id)
                  .execution_options(populate_existing=True))
    if not a:
        raise HTTPException(404, "Application not found")
    return a


def _conditions(type_, status, state, district, q):
    c = []
    if type_:
        c.append(Application.application_type == type_)
    if status:
        c.append(Application.status == status)
    if state:
        c.append(Property.state.ilike(state))
    if district:
        c.append(Property.district.ilike(district))
    if q:
        like = f"%{q}%"
        c.append(or_(Application.application_number.ilike(like), User.full_name.ilike(like),
                     User.phone.ilike(like), User.email.ilike(like), Property.village.ilike(like),
                     Property.district.ilike(like)))
    return c


def _joined(stmt):
    return stmt.join(User, Application.user_id == User.id).join(Property, Property.application_id == Application.id)


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    by_status = dict(db.execute(select(Application.status, func.count()).group_by(Application.status)).all())
    by_type = dict(db.execute(select(Application.application_type, func.count())
                              .group_by(Application.application_type)).all())
    due = db.scalar(select(func.count(FollowUp.id)).where(FollowUp.completed_at.is_(None),
                                                         FollowUp.reminder_at <= now()))
    recent = db.scalars(select(Application).options(*LIST_LOAD).order_by(Application.submitted_at.desc())
                        .limit(8)).all()
    since = now() - timedelta(days=56)
    stamps = db.scalars(select(Application.submitted_at).where(Application.submitted_at >= since)).all()
    counts = [0] * 8
    for t in stamps:
        t = t.replace(tzinfo=timezone.utc) if t.tzinfo is None else t
        idx = 7 - int((now() - t).days // 7)
        if 0 <= idx < 8:
            counts[idx] += 1
    weekly = [{"week_start": iso(now() - timedelta(days=7 * (8 - i))), "count": c} for i, c in enumerate(counts)]
    return {"total": sum(by_status.values()), "by_status": by_status, "by_type": by_type, "weekly": weekly,
            "pending_review": by_status.get("SUBMITTED", 0) + by_status.get("UNDER_REVIEW", 0),
            "users": db.scalar(select(func.count(User.id)).where(User.role == "USER")),
            "follow_ups_due": due, "recent": [summary_out(a, True) for a in recent]}


@router.get("/applications")
def list_apps(type: str | None = None, status: str | None = None, state: str | None = None,
              district: str | None = None, q: str | None = Query(None, max_length=100),
              page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    if status and status not in STATUSES:
        raise HTTPException(422, "Unknown status")
    conds = _conditions(type, status, state, district, q)
    total = db.scalar(_joined(select(func.count(Application.id))).where(*conds))
    rows = db.scalars(_joined(select(Application)).where(*conds).options(*LIST_LOAD)
                      .order_by(Application.submitted_at.desc()).offset((page - 1) * page_size)
                      .limit(page_size)).all()
    return {"total": total, "page": page, "page_size": page_size, "items": [summary_out(a, True) for a in rows]}


def _safe(v):  # neutralise spreadsheet formula injection
    s = "" if v is None else str(v)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


@router.get("/applications-export.csv")
def export_csv(type: str | None = None, status: str | None = None, state: str | None = None,
               district: str | None = None, q: str | None = None, admin: User = Depends(require_admin),
               db: Session = Depends(get_db)):
    conds = _conditions(type, status, state, district, q)
    rows = db.scalars(_joined(select(Application)).where(*conds).options(*LIST_LOAD)
                      .order_by(Application.submitted_at.desc())).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Application", "Type", "Status", "Submitted", "Name", "Phone", "Email", "State", "District",
                "Village", "Area", "Unit", "Area (sq ft)", "Land type", "Amount (INR)", "Funding route"])
    for a in rows:
        s = summary_out(a, True)
        w.writerow([_safe(x) for x in [a.application_number, a.application_type, a.status, s["submitted_at"],
                    a.user.full_name, a.user.phone, a.user.email, a.property.state, a.property.district,
                    a.property.village, a.property.land_area, a.property.area_unit, a.property.area_sqft,
                    a.property.land_type, s["amount"], a.loan.funding_route if a.loan else ""]])
    audit(db, admin, "applications.exported", meta={"rows": len(rows)})
    db.commit()
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": 'attachment; filename="applications.csv"'})


@router.get("/applications/{app_id}")
def get_app(app_id: uuid.UUID, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    a = _get(db, app_id)
    audit(db, admin, "application.viewed", "application", a.id)
    db.commit()
    return detail_out(a, admin=True)


@router.patch("/applications/{app_id}/status")
def set_status(app_id: uuid.UUID, data: StatusUpdate, admin: User = Depends(require_admin),
               db: Session = Depends(get_db)):
    a = _get(db, app_id)
    if a.status == data.status:
        raise HTTPException(409, "The application already has this status")
    change_status(db, a, data.status, admin, data.remarks, data.notify_user)
    db.commit()
    return detail_out(_get(db, app_id), admin=True)


@router.post("/applications/{app_id}/notes", status_code=201)
def add_note(app_id: uuid.UUID, data: NoteIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    a = _get(db, app_id)
    db.add(AdminNote(application_id=a.id, admin_id=admin.id, note=data.note))
    audit(db, admin, "note.added", "application", a.id)
    db.commit()
    return detail_out(_get(db, app_id), admin=True)


@router.post("/applications/{app_id}/contacts", status_code=201)
def add_contact(app_id: uuid.UUID, data: ContactIn, admin: User = Depends(require_admin),
                db: Session = Depends(get_db)):
    a = _get(db, app_id)
    db.add(ContactLog(application_id=a.id, admin_id=admin.id, **data.model_dump()))
    audit(db, admin, "contact.logged", "application", a.id)
    db.commit()
    return detail_out(_get(db, app_id), admin=True)


@router.post("/applications/{app_id}/follow-ups", status_code=201)
def add_follow_up(app_id: uuid.UUID, data: FollowUpIn, admin: User = Depends(require_admin),
                  db: Session = Depends(get_db)):
    a = _get(db, app_id)
    try:
        when = datetime.fromisoformat(data.reminder_at.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(422, "Invalid reminder date")
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    db.add(FollowUp(application_id=a.id, admin_id=admin.id, reminder_at=when, description=data.description))
    audit(db, admin, "followup.created", "application", a.id)
    db.commit()
    return detail_out(_get(db, app_id), admin=True)


@router.post("/follow-ups/{fid}/complete")
def complete_follow_up(fid: uuid.UUID, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    f = db.get(FollowUp, fid)
    if not f:
        raise HTTPException(404, "Follow-up not found")
    f.completed_at = now()
    audit(db, admin, "followup.completed", "application", f.application_id)
    db.commit()
    return {"ok": True}


@router.get("/follow-ups")
def list_follow_ups(include_done: bool = False, db: Session = Depends(get_db)):
    stmt = select(FollowUp, Application).join(Application, FollowUp.application_id == Application.id)
    if not include_done:
        stmt = stmt.where(FollowUp.completed_at.is_(None))
    rows = db.execute(stmt.order_by(FollowUp.reminder_at).limit(200)).all()
    return [{"id": str(f.id), "application_id": str(a.id), "application_number": a.application_number,
             "reminder_at": iso(f.reminder_at), "description": f.description, "completed_at": iso(f.completed_at),
             "overdue": f.completed_at is None and f.reminder_at.replace(tzinfo=timezone.utc) <= now()}
            for f, a in rows]


@router.post("/applications/{app_id}/referrals", status_code=201)
def add_referral(app_id: uuid.UUID, data: ReferralIn, admin: User = Depends(require_admin),
                 db: Session = Depends(get_db)):
    a = _get(db, app_id)
    if not a.external_sharing_consent_at:
        raise HTTPException(409, "The applicant has not consented to share their details externally")
    if (data.referral_type == "LENDER") != (a.application_type == "LAND_LOAN"):
        raise HTTPException(422, "Use a lender referral for loan applications and a buyer referral for land sales")
    db.add(Referral(application_id=a.id, consent_recorded_at=a.external_sharing_consent_at, **data.model_dump()))
    audit(db, admin, "referral.created", "application", a.id, {"partner": data.partner_name})
    db.commit()
    return detail_out(_get(db, app_id), admin=True)


@router.patch("/referrals/{rid}")
def update_referral(rid: uuid.UUID, data: ReferralUpdate, admin: User = Depends(require_admin),
                    db: Session = Depends(get_db)):
    r = db.get(Referral, rid)
    if not r:
        raise HTTPException(404, "Referral not found")
    r.referral_status = data.referral_status
    if data.notes is not None:
        r.notes = data.notes
    audit(db, admin, "referral.updated", "application", r.application_id)
    db.commit()
    return {"ok": True}


@router.get("/referrals")
def list_referrals(db: Session = Depends(get_db)):
    rows = db.execute(select(Referral, Application).join(Application, Referral.application_id == Application.id)
                      .order_by(Referral.created_at.desc()).limit(200)).all()
    return [{"id": str(r.id), "application_id": str(a.id), "application_number": a.application_number,
             "referral_type": r.referral_type, "partner_name": r.partner_name,
             "referral_status": r.referral_status, "created_at": iso(r.created_at)} for r, a in rows]


@router.get("/documents/{doc_id}/download")
def admin_download(doc_id: uuid.UUID, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return serve_document(db, doc_id, admin)


@router.patch("/documents/{doc_id}")
def verify_doc(doc_id: uuid.UUID, data: DocVerify, admin: User = Depends(require_admin),
               db: Session = Depends(get_db)):
    d = db.get(Document, doc_id)
    if not d:
        raise HTTPException(404, "Document not found")
    d.verification_status = data.verification_status
    audit(db, admin, "document.verification_changed", "document", d.id, {"to": data.verification_status})
    db.commit()
    return {"ok": True}


@router.get("/users")
def list_users(q: str | None = Query(None, max_length=100), db: Session = Depends(get_db)):
    counts = dict(db.execute(select(Application.user_id, func.count()).group_by(Application.user_id)).all())
    stmt = select(User).order_by(User.created_at.desc()).limit(500)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(User.full_name.ilike(like), User.email.ilike(like), User.phone.ilike(like)))
    return [{"id": str(u.id), "full_name": u.full_name, "email": u.email, "phone": u.phone, "role": u.role,
             "email_verified": u.email_verified, "is_active": u.is_active, "created_at": iso(u.created_at),
             "applications": counts.get(u.id, 0)} for u in db.scalars(stmt)]


@router.patch("/users/{uid}")
def set_user_active(uid: uuid.UUID, data: UserActive, admin: User = Depends(require_admin),
                    db: Session = Depends(get_db)):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found")
    if u.id == admin.id or u.role == "ADMIN":
        raise HTTPException(409, "Administrator accounts cannot be changed here")
    u.is_active = data.is_active
    if not data.is_active:
        db.execute(update(UserSession).where(UserSession.user_id == u.id, UserSession.revoked_at.is_(None))
                   .values(revoked_at=now()))
    audit(db, admin, "user.active_changed", "user", u.id, {"is_active": data.is_active})
    db.commit()
    return {"ok": True}


@router.get("/audit")
def audit_trail(request: Request, limit: int = Query(100, ge=1, le=300), db: Session = Depends(get_db)):
    """Recent security-relevant events: sign-ins (and failures), exports, document downloads, status changes."""
    since = now() - timedelta(hours=24)
    failed = db.scalar(select(func.count(AuditLog.id)).where(AuditLog.action == "login.failed", AuditLog.created_at >= since)) or 0
    admin_ids = select(User.id).where(User.role == "ADMIN")
    admin_ok = db.scalar(select(func.count(AuditLog.id)).where(AuditLog.action == "login.success", AuditLog.created_at >= since, AuditLog.actor_id.in_(admin_ids))) or 0
    rows = db.execute(select(AuditLog, User.email).outerjoin(User, AuditLog.actor_id == User.id).order_by(AuditLog.created_at.desc()).limit(limit)).all()
    return {"your_ip": client_ip(request), "failed_24h": failed, "admin_logins_24h": admin_ok,
            "items": [{"id": str(a.id), "created_at": iso(a.created_at), "action": a.action, "actor": email,
                       "resource_type": a.resource_type, "ip": (a.meta or {}).get("ip"), "target": (a.meta or {}).get("hint"), "admin": bool((a.meta or {}).get("admin"))} for a, email in rows]}
