import html
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import EmailOutbox, FollowUp, Application, now

STATUS_LABELS = {
    "SUBMITTED": "Submitted", "UNDER_REVIEW": "Under review",
    "MORE_INFORMATION_REQUIRED": "More information required", "QUALIFIED": "Qualified",
    "CONTACTED": "Contacted", "NEGOTIATION": "Negotiation", "DUE_DILIGENCE": "Due diligence",
    "APPROVED_FOR_NEXT_STAGE": "Approved for next stage", "REFERRED": "Referred",
    "COMPLETED": "Completed", "REJECTED": "Not proceeding", "WITHDRAWN": "Withdrawn", "CLOSED": "Closed",
}
E = html.escape


def layout(title: str, body: str) -> str:
    """Branded, table-based HTML that renders consistently in Gmail, Outlook and phone clients."""
    return (
        '<div style="background:#F6F8FB;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#1E2A38;line-height:1.55">'
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e1d8;border-radius:6px;overflow:hidden">'
        f'<tr><td style="background:#0A1F33;padding:18px 24px"><span style="font-family:Georgia,\'Times New Roman\',serif;font-size:21px;font-weight:bold;color:#F6F8FB">{E(settings.app_name)}</span></td></tr>'
        '<tr><td style="height:3px;line-height:3px;font-size:0;background:#F2A93B">&nbsp;</td></tr>'
        f'<tr><td style="padding:26px 24px 10px;color:#1E2A38;font-size:15px"><h2 style="margin:0 0 14px;font-family:Georgia,\'Times New Roman\',serif;font-size:22px;color:#0A1F33">{E(title)}</h2>{body}</td></tr>'
        '<tr><td style="padding:16px 24px;background:#F6F8FB;border-top:1px solid #e3e1d8;font-size:12px;color:#6b7580">'
        f'You are receiving this because of activity on your {E(settings.app_name)} account or inquiry. '
        'An inquiry is not an offer to buy, a loan approval or a commitment to lend.</td></tr></table></div>'
    )


def queue_email(db: Session, to: str, subject: str, body_html: str, template: str, application_id=None) -> None:
    db.add(EmailOutbox(recipient_email=to, subject=subject, body_html=body_html,
                       template_name=template, application_id=application_id))


def button(url: str, label: str) -> str:
    return (f'<p style="margin:20px 0"><a href="{E(url)}" style="background:#0A1F33;color:#ffffff;padding:12px 22px;'
            f'text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;font-size:15px">{E(label)}</a></p>')


def send_via_provider(row: EmailOutbox) -> str:
    if not settings.email_provider_api_key:
        if settings.is_prod:
            raise RuntimeError("EMAIL_PROVIDER_API_KEY is not set: refusing to pretend an email was sent")
        print(f"[email:dev] to={row.recipient_email} subject={row.subject}\n{row.body_html}\n")
        return "dev-log"
    r = httpx.post("https://api.resend.com/emails",
                   headers={"Authorization": f"Bearer {settings.email_provider_api_key}"},
                   json={"from": settings.email_from, "to": [row.recipient_email],
                         "subject": row.subject, "html": row.body_html}, timeout=15)
    r.raise_for_status()
    return r.json().get("id", "")


def claim_outbox(db: Session, batch: int = 20) -> list:
    """Reserve due emails for THIS worker. Rows are locked with SKIP LOCKED while being claimed and then leased
    for 5 minutes, so several server processes never send the same email (a worker that dies mid-send simply
    lets the lease expire and the email is retried)."""
    rows = db.scalars(select(EmailOutbox).where(
        EmailOutbox.delivery_status == "PENDING", EmailOutbox.scheduled_at <= now(), EmailOutbox.attempt_count < 5)
        .order_by(EmailOutbox.scheduled_at).limit(batch).with_for_update(skip_locked=True)).all()
    for r in rows:
        r.attempt_count += 1
        r.scheduled_at = now() + timedelta(minutes=5)
    db.commit()
    return [r.id for r in rows]


def process_outbox(db: Session, batch: int = 20) -> int:
    ids = claim_outbox(db, batch)
    for rid in ids:
        row = db.get(EmailOutbox, rid)
        try:
            row.provider_message_id = send_via_provider(row)
            row.delivery_status, row.sent_at, row.last_error = "SENT", now(), None
        except Exception as exc:  # retry later with backoff; FAILED after 5 attempts
            row.last_error = str(exc)[:500]
            row.scheduled_at = now() + timedelta(minutes=2 ** row.attempt_count)
            if row.attempt_count >= 5:
                row.delivery_status = "FAILED"
        db.commit()
    return len(ids)


def queue_due_followups(db: Session) -> int:
    rows = db.scalars(select(FollowUp).where(FollowUp.completed_at.is_(None),
                      FollowUp.reminder_sent_at.is_(None), FollowUp.reminder_at <= now()).with_for_update(skip_locked=True)).all()
    for f in rows:
        a = db.get(Application, f.application_id)
        body = (f"<p>Follow-up due for <b>{E(a.application_number)}</b>:</p><p>{E(f.description)}</p>"
                + button(f"{settings.frontend_url}/admin/applications/{a.id}", "Open application"))
        queue_email(db, settings.admin_notification_email, f"Follow-up due: {a.application_number}",
                    layout("Follow-up reminder", body), "followup_reminder", a.id)
        f.reminder_sent_at = now()
    db.commit()
    return len(rows)
