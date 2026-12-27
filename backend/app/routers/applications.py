import uuid
from pathlib import Path

from datetime import timedelta

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user
from ..models import Application, Document, User, now
from ..schemas import TERMINAL, USER_WITHDRAWABLE, ApplicationCreate
from ..security import rate_limit
from ..services import storage
from ..services.applications import audit, change_status, create_application
from ..services.serializers import detail_out, doc_out, summary_out

router = APIRouter(tags=["applications"])
DOC_TYPES = {"PHOTO", "OWNERSHIP_DOCUMENT", "PATTA_CHITTA", "ENCUMBRANCE_CERTIFICATE", "TITLE_DEED", "OTHER"}
LOAD = (selectinload(Application.user), selectinload(Application.property), selectinload(Application.sale),
        selectinload(Application.loan), selectinload(Application.documents), selectinload(Application.history))


def _own(db: Session, app_id: uuid.UUID, user: User) -> Application:
    a = db.scalar(select(Application).options(*LOAD).where(Application.id == app_id,
                                                         Application.user_id == user.id))
    if not a:  # same answer for "missing" and "someone else's": no information leak
        raise HTTPException(404, "Application not found")
    return a


@router.post("/applications", status_code=201)
def submit(data: ApplicationCreate, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not user.email_verified:
        raise HTTPException(403, "Verify your email before submitting")
    rate_limit(request, "submit", 30, 3600, str(user.id))
    today = db.scalar(select(func.count(Application.id)).where(Application.user_id == user.id, Application.submitted_at >= now() - timedelta(hours=24)))
    if today >= 10:
        raise HTTPException(429, "You have sent several inquiries today. Please wait a day, or contact us if you need to send more")
    if db.scalar(select(func.count(Application.id)).where(Application.user_id == user.id)) >= 100:
        raise HTTPException(429, "Application limit reached. Please contact us")
    app = create_application(db, user, data)
    return {"id": str(app.id), "application_number": app.application_number}


@router.get("/applications")
def list_mine(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Application).options(*LOAD).where(Application.user_id == user.id)
                      .order_by(Application.submitted_at.desc())).all()
    return [summary_out(a) for a in rows]


@router.get("/applications/{app_id}")
def get_mine(app_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return detail_out(_own(db, app_id, user))


@router.post("/applications/{app_id}/withdraw")
def withdraw(app_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = _own(db, app_id, user)
    if a.status not in USER_WITHDRAWABLE:
        raise HTTPException(409, "This application can no longer be withdrawn online. Please contact us")
    change_status(db, a, "WITHDRAWN", user, "Withdrawn by applicant", notify=False)
    db.commit()
    return detail_out(a)


@router.post("/applications/{app_id}/documents", status_code=201)
def upload(app_id: uuid.UUID, document_type: str = Form(...), file: UploadFile = File(...),
                 user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = _own(db, app_id, user)
    if a.status in TERMINAL:
        raise HTTPException(409, "This application is closed, so new files cannot be added")
    if document_type not in DOC_TYPES:
        raise HTTPException(422, "Unknown document type")
    if len(a.documents) >= 15:
        raise HTTPException(409, "You can attach up to 15 files to one application")
    data = file.file.read(storage.MAX_BYTES + 1)  # plain def: FastAPI runs it in a worker thread, so slow storage cannot stall the server
    if not data or len(data) > storage.MAX_BYTES:
        raise HTTPException(413, "Files must be between 1 byte and 10 MB")
    mime = storage.detect_mime(data)
    if not mime:
        raise HTTPException(415, "Only JPG, PNG, WebP and PDF files are accepted")
    key = f"{a.id}/{uuid.uuid4().hex}.{storage.ALLOWED[mime][0]}"
    storage.save(key, data, mime)
    d = Document(application_id=a.id, uploaded_by=user.id, document_type=document_type,
                 original_filename=Path(file.filename or "file").name[:200], storage_key=key,
                 mime_type=mime, file_size_bytes=len(data))
    db.add(d)
    audit(db, user, "document.uploaded", "application", a.id)
    db.commit()
    return doc_out(d)


def serve_document(db: Session, doc_id: uuid.UUID, user: User):
    d = db.get(Document, doc_id)
    if not d:
        raise HTTPException(404, "Document not found")
    a = db.get(Application, d.application_id)
    if user.role != "ADMIN" and a.user_id != user.id:
        raise HTTPException(404, "Document not found")
    audit(db, user, "document.downloaded", "document", d.id)
    db.commit()
    url = storage.signed_url(d.storage_key)
    if url:
        return RedirectResponse(url, status_code=302)
    return FileResponse(storage.local_path(d.storage_key), media_type=d.mime_type, filename=d.original_filename,
                        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


@router.get("/documents/{doc_id}/download")
def download(doc_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return serve_document(db, doc_id, user)
