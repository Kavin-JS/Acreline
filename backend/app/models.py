import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (JSON, DDL, BigInteger, Boolean, DateTime, ForeignKey, Index,
                        Integer, Numeric, String, Text, Uuid, event)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

TS = DateTime(timezone=True)


def uid() -> uuid.UUID:
    return uuid.uuid4()


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


event.listen(
    Base.metadata,
    "after_create",
    DDL("CREATE SEQUENCE IF NOT EXISTS application_seq").execute_if(dialect="postgresql"),
)


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    full_name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str] = mapped_column(String(255), unique=True)  # stored lower-case
    phone: Mapped[str] = mapped_column(String(20), index=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(10), default="USER")
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    mfa_secret_enc: Mapped[str | None] = mapped_column(Text)
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_at: Mapped[datetime] = mapped_column(TS, default=now)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class UserSession(Base):
    __tablename__ = "user_sessions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    csrf_token: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(TS)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class AuthToken(Base):
    """Single-use, expiring, hashed tokens for email verification and password reset."""
    __tablename__ = "auth_tokens"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(30))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    used_at: Mapped[datetime | None] = mapped_column(TS)


class Application(Base):
    __tablename__ = "applications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_number: Mapped[str] = mapped_column(String(30), unique=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    application_type: Mapped[str] = mapped_column(String(20), index=True)  # LAND_SELL | LAND_LOAN
    status: Mapped[str] = mapped_column(String(40), default="SUBMITTED", index=True)
    external_sharing_consent_at: Mapped[datetime | None] = mapped_column(TS)
    submitted_at: Mapped[datetime] = mapped_column(TS, default=now, index=True)
    updated_at: Mapped[datetime] = mapped_column(TS, default=now, onupdate=now)
    closed_at: Mapped[datetime | None] = mapped_column(TS)

    user: Mapped[User] = relationship()
    property: Mapped["Property"] = relationship(back_populates="application", uselist=False)
    sale: Mapped["SaleDetail | None"] = relationship(uselist=False)
    loan: Mapped["LoanDetail | None"] = relationship(uselist=False)
    documents: Mapped[list["Document"]] = relationship(order_by="Document.uploaded_at")
    history: Mapped[list["StatusHistory"]] = relationship(order_by="StatusHistory.changed_at")
    notes: Mapped[list["AdminNote"]] = relationship(order_by="AdminNote.created_at.desc()")
    contacts: Mapped[list["ContactLog"]] = relationship(order_by="ContactLog.contacted_at.desc()")
    follow_ups: Mapped[list["FollowUp"]] = relationship(order_by="FollowUp.reminder_at")
    referrals: Mapped[list["Referral"]] = relationship(order_by="Referral.created_at.desc()")


class Property(Base):
    __tablename__ = "properties"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), unique=True)
    state: Mapped[str] = mapped_column(String(100))
    district: Mapped[str] = mapped_column(String(100))
    taluk: Mapped[str | None] = mapped_column(String(100))
    village: Mapped[str | None] = mapped_column(String(150))
    pincode: Mapped[str | None] = mapped_column(String(10))
    landmark: Mapped[str | None] = mapped_column(Text)
    survey_number: Mapped[str | None] = mapped_column(String(100))
    subdivision_number: Mapped[str | None] = mapped_column(String(100))
    land_area: Mapped[Decimal] = mapped_column(Numeric(16, 4))
    area_unit: Mapped[str] = mapped_column(String(20))
    area_sqft: Mapped[Decimal] = mapped_column(Numeric(18, 2))  # normalised for comparison
    land_type: Mapped[str] = mapped_column(String(20))
    ownership_type: Mapped[str] = mapped_column(String(20))
    owner_count: Mapped[int] = mapped_column(Integer, default=1)
    owners: Mapped[list | None] = mapped_column(JSON)  # [{name, percentage}]
    road_access: Mapped[bool | None] = mapped_column(Boolean)
    water_availability: Mapped[bool | None] = mapped_column(Boolean)
    electricity_availability: Mapped[bool | None] = mapped_column(Boolean)
    estimated_market_value: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))
    has_existing_mortgage: Mapped[bool] = mapped_column(Boolean, default=False)
    has_legal_dispute: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)

    application: Mapped[Application] = relationship(back_populates="property")
    __table_args__ = (Index("idx_property_location", "state", "district", "taluk"),)


class SaleDetail(Base):
    __tablename__ = "land_sale_details"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), unique=True)
    expected_selling_price: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    price_negotiable: Mapped[bool] = mapped_column(Boolean, default=True)
    ownership_document_available: Mapped[bool] = mapped_column(Boolean, default=False)
    patta_available: Mapped[bool | None] = mapped_column(Boolean)
    chitta_available: Mapped[bool | None] = mapped_column(Boolean)
    encumbrance_certificate_available: Mapped[bool | None] = mapped_column(Boolean)
    title_deed_available: Mapped[bool | None] = mapped_column(Boolean)
    additional_information: Mapped[str | None] = mapped_column(Text)


class LoanDetail(Base):
    __tablename__ = "loan_details"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), unique=True)
    funding_route: Mapped[str] = mapped_column(String(10))  # DIRECT | EXTERNAL | EITHER
    required_loan_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    loan_purpose: Mapped[str] = mapped_column(Text)
    preferred_tenure_months: Mapped[int | None] = mapped_column(Integer)
    occupation: Mapped[str | None] = mapped_column(String(100))
    monthly_income_range: Mapped[str | None] = mapped_column(String(50))
    existing_loan_details: Mapped[str | None] = mapped_column(Text)
    ownership_document_available: Mapped[bool] = mapped_column(Boolean, default=False)
    additional_information: Mapped[str | None] = mapped_column(Text)


class Document(Base):
    __tablename__ = "documents"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    uploaded_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    document_type: Mapped[str] = mapped_column(String(40))
    original_filename: Mapped[str] = mapped_column(String(255))
    storage_key: Mapped[str] = mapped_column(Text, unique=True)
    mime_type: Mapped[str] = mapped_column(String(100))
    file_size_bytes: Mapped[int] = mapped_column(BigInteger)
    verification_status: Mapped[str] = mapped_column(String(20), default="PENDING")
    uploaded_at: Mapped[datetime] = mapped_column(TS, default=now)


class StatusHistory(Base):
    __tablename__ = "application_status_history"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    old_status: Mapped[str | None] = mapped_column(String(40))
    new_status: Mapped[str] = mapped_column(String(40))
    changed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    remarks: Mapped[str | None] = mapped_column(Text)
    changed_at: Mapped[datetime] = mapped_column(TS, default=now)


class AdminNote(Base):
    __tablename__ = "admin_notes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    admin_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    note: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class ContactLog(Base):
    __tablename__ = "contact_logs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    admin_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    contact_method: Mapped[str] = mapped_column(String(20))
    summary: Mapped[str] = mapped_column(Text)
    contacted_at: Mapped[datetime] = mapped_column(TS, default=now)


class FollowUp(Base):
    __tablename__ = "follow_ups"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    admin_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    reminder_at: Mapped[datetime] = mapped_column(TS, index=True)
    description: Mapped[str] = mapped_column(Text)
    completed_at: Mapped[datetime | None] = mapped_column(TS)
    reminder_sent_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class Referral(Base):
    __tablename__ = "referrals"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="RESTRICT"), index=True)
    referral_type: Mapped[str] = mapped_column(String(10))  # BUYER | LENDER
    partner_name: Mapped[str] = mapped_column(String(150))
    partner_contact: Mapped[str | None] = mapped_column(Text)
    referral_status: Mapped[str] = mapped_column(String(30), default="PENDING")
    consent_recorded_at: Mapped[datetime] = mapped_column(TS)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class EmailOutbox(Base):
    __tablename__ = "email_outbox"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    recipient_email: Mapped[str] = mapped_column(String(255))
    template_name: Mapped[str] = mapped_column(String(100))
    subject: Mapped[str] = mapped_column(String(300))
    body_html: Mapped[str] = mapped_column(Text)
    application_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("applications.id", ondelete="SET NULL"))
    delivery_status: Mapped[str] = mapped_column(String(10), default="PENDING", index=True)
    provider_message_id: Mapped[str | None] = mapped_column(Text)
    attempt_count: Mapped[int] = mapped_column(Integer, default=0)
    last_error: Mapped[str | None] = mapped_column(Text)
    scheduled_at: Mapped[datetime] = mapped_column(TS, default=now)
    sent_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    action: Mapped[str] = mapped_column(String(100))
    resource_type: Mapped[str | None] = mapped_column(String(100))
    resource_id: Mapped[str | None] = mapped_column(String(64))
    meta: Mapped[dict | None] = mapped_column("metadata", JSON)
    created_at: Mapped[datetime] = mapped_column(TS, default=now, index=True)
