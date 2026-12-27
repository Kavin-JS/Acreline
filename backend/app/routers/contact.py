from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..schemas import ContactFormIn
from ..security import rate_limit
from ..services.emails import E, layout, queue_email

router = APIRouter(tags=["contact"])


@router.post("/contact", status_code=202)
def contact(data: ContactFormIn, request: Request, db: Session = Depends(get_db)):
    """Public contact form. Queues an email to the owner; nothing is stored beyond the outbox."""
    rate_limit(request, "contact", 5, 3600)
    ok = {"message": "Thank you. We have your message and will reply by email or phone."}
    if data.website:  # honeypot filled in: pretend success, send nothing
        return ok
    ref = f"<p>Application reference: <b>{E(data.reference)}</b></p>" if data.reference else ""
    body = (f"<p><b>{E(data.name)}</b><br>Email: <a href=\"mailto:{E(data.email)}\">{E(data.email)}</a>"
            f"{'<br>Phone: ' + E(data.phone) if data.phone else ''}</p>{ref}"
            f"<p style=\"white-space:pre-wrap\">{E(data.message)}</p>")
    queue_email(db, settings.admin_notification_email, f"Website message from {data.name}",
                layout("New message from the contact form", body), "contact_form")
    db.commit()
    return ok
