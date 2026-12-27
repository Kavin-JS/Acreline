from datetime import datetime, timezone

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from ..config import settings
from ..models import (Application, AuditLog, LoanDetail, Property, SaleDetail, StatusHistory, User)
from ..schemas import SQFT_PER_UNIT, ApplicationCreate
from .emails import E, button, layout, queue_email


def audit(db: Session, actor: User | None, action: str, rtype: str | None = None, rid=None, meta=None):
    db.add(AuditLog(actor_id=actor.id if actor else None, action=action, resource_type=rtype,
                    resource_id=str(rid) if rid else None, meta=meta))


def next_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    if db.bind.dialect.name == "postgresql":
        n = db.scalar(text("SELECT nextval('application_seq')"))
    else:  # dev/test fallback only
        n = (db.scalar(select(func.count(Application.id))) or 0) + 1
    return f"LAND-{year}-{n:06d}"


def create_application(db: Session, user: User, data: ApplicationCreate) -> Application:
    """One transaction: application, property, details, history, outbox rows."""
    now_ = datetime.now(timezone.utc)
    app = Application(application_number=next_number(db), user_id=user.id,
                      application_type=data.application_type, status="SUBMITTED",
                      external_sharing_consent_at=now_ if data.consent_external_sharing else None)
    db.add(app)
    db.flush()
    p = data.property
    pdata = p.model_dump(exclude={"owners"})
    db.add(Property(application_id=app.id, **pdata,
                    owners=[{"name": o.name, "percentage": float(o.percentage) if o.percentage is not None else None}
                            for o in p.owners],
                    area_sqft=(p.land_area * SQFT_PER_UNIT[p.area_unit]).quantize(SQFT_PER_UNIT["SQFT"] / 100)))
    if data.application_type == "LAND_SELL":
        db.add(SaleDetail(application_id=app.id, **data.sale.model_dump()))
        label, headline = "Land-selling", f"Expected price: ₹{data.sale.expected_selling_price:,.0f}"
    else:
        db.add(LoanDetail(application_id=app.id, **data.loan.model_dump()))
        label, headline = "Loan-against-land", f"Requested amount: ₹{data.loan.required_loan_amount:,.0f}"
    db.add(StatusHistory(application_id=app.id, old_status=None, new_status="SUBMITTED",
                         changed_by=user.id, remarks="Application submitted"))
    audit(db, user, "application.submitted", "application", app.id)

    owner_body = (f"<p><b>{E(user.full_name)}</b> ({E(user.phone)}, {E(user.email)}) submitted a {label.lower()} inquiry.</p>"
                  f"<p>{E(p.village or '')} {E(p.district)}, {E(p.state)}<br>{p.land_area} {p.area_unit.lower()} "
                  f"({E(p.land_type.title())})<br>{E(headline)}</p>"
                  + button(f"{settings.frontend_url}/admin/applications/{app.id}", "Review in dashboard"))
    queue_email(db, settings.admin_notification_email, f"New {label} application – {app.application_number}",
                layout("New application received", owner_body), "owner_new_application", app.id)
    user_body = (f"<p>Hello {E(user.full_name)},</p><p>We have received your {label.lower()} inquiry. "
                 f"Your reference number is <b>{app.application_number}</b>.</p>"
                 "<p>It is now waiting for review. We will contact you if we wish to take it forward. "
                 "This is an acknowledgement only.</p>"
                 + button(f"{settings.frontend_url}/dashboard/applications/{app.id}", "Track your application"))
    queue_email(db, user.email, "Your application has been received",
                layout("We received your application", user_body), "user_confirmation", app.id)
    db.commit()
    return app


def change_status(db: Session, app: Application, new: str, actor: User | None, remarks: str | None,
                  notify: bool = True) -> None:
    old = app.status
    app.status = new
    app.closed_at = datetime.now(timezone.utc) if new in {"COMPLETED", "REJECTED", "WITHDRAWN", "CLOSED"} else None
    db.add(StatusHistory(application_id=app.id, old_status=old, new_status=new,
                         changed_by=actor.id if actor else app.user_id, remarks=remarks))
    audit(db, actor, "application.status_changed", "application", app.id, {"from": old, "to": new})
    if notify:
        from .emails import STATUS_LABELS
        extra = ""
        if new == "REJECTED":
            extra = ("<p>We are not able to take this inquiry forward. Thank you for telling us about your land. "
                     "You are welcome to send another inquiry in future.</p>")
        if new == "APPROVED_FOR_NEXT_STAGE":
            extra = ("<p><b>Please note:</b> this is not a loan approval or an offer to buy. "
                     "It means we would like to continue discussions and verification.</p>")
        body = (f"<p>Hello {E(app.user.full_name)},</p><p>The status of application <b>{app.application_number}</b> "
                f"is now <b>{STATUS_LABELS[new]}</b>.</p>"
                + (f"<p>{E(remarks)}</p>" if remarks else "") + extra
                + button(f"{settings.frontend_url}/dashboard/applications/{app.id}", "View application"))
        queue_email(db, app.user.email, f"Update on {app.application_number}: {STATUS_LABELS[new]}",
                    layout("Application update", body), "status_update", app.id)
