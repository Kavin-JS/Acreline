import re
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

STATUSES = ["SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "QUALIFIED", "CONTACTED",
            "NEGOTIATION", "DUE_DILIGENCE", "APPROVED_FOR_NEXT_STAGE", "REFERRED", "COMPLETED",
            "REJECTED", "WITHDRAWN", "CLOSED"]
Status = Literal[tuple(STATUSES)]  # type: ignore[valid-type]
TERMINAL = {"COMPLETED", "REJECTED", "WITHDRAWN", "CLOSED"}
USER_WITHDRAWABLE = {"SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "QUALIFIED", "CONTACTED"}

# Regional units (guntha, kanal, bigha...) are intentionally excluded: their size varies by state.
SQFT_PER_UNIT = {"ACRE": Decimal("43560"), "HECTARE": Decimal("107639.104"), "CENT": Decimal("435.6"),
                 "GROUND": Decimal("2400"), "SQFT": Decimal("1"), "SQM": Decimal("10.7639104"),
                 "SQYD": Decimal("9")}


class Base(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


def clean_phone(v: str) -> str:
    d = re.sub(r"[\s\-()]", "", v)
    d = re.sub(r"^(\+91|91|0)", "", d) if len(re.sub(r"\D", "", d)) > 10 else d
    if not re.fullmatch(r"[6-9]\d{9}", d):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return d


class RegisterIn(Base):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: str
    password: str = Field(min_length=10, max_length=128)
    consent: bool

    _p = field_validator("phone")(clean_phone)

    @field_validator("consent")
    @classmethod
    def must_consent(cls, v):
        if not v:
            raise ValueError("You must accept the privacy policy and terms to register")
        return v


class LoginIn(Base):
    email: EmailStr
    password: str = Field(max_length=128)
    mfa_code: str | None = Field(None, max_length=10)


class EmailIn(Base):
    email: EmailStr


class TokenIn(Base):
    token: str = Field(max_length=200)


class ResetIn(Base):
    token: str = Field(max_length=200)
    password: str = Field(min_length=10, max_length=128)


class ProfileUpdate(Base):
    full_name: str | None = Field(None, min_length=2, max_length=150)
    phone: str | None = None

    _p = field_validator("phone")(lambda cls, v: clean_phone(v) if v else v)


class OwnerIn(Base):
    name: str = Field(min_length=1, max_length=150)
    percentage: Decimal | None = Field(None, ge=0, le=100)


class PropertyIn(Base):
    state: str = Field(min_length=2, max_length=100)
    district: str = Field(min_length=2, max_length=100)
    taluk: str | None = Field(None, max_length=100)
    village: str | None = Field(None, max_length=150)
    pincode: str | None = Field(None, pattern=r"^[1-9][0-9]{5}$")
    landmark: str | None = Field(None, max_length=500)
    survey_number: str | None = Field(None, max_length=100)
    subdivision_number: str | None = Field(None, max_length=100)
    land_area: Decimal = Field(gt=0, lt=Decimal("1000000000"), max_digits=16, decimal_places=4)
    area_unit: Literal["ACRE", "HECTARE", "CENT", "GROUND", "SQFT", "SQM", "SQYD"]
    land_type: Literal["AGRICULTURAL", "RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "OTHER"]
    ownership_type: Literal["INDIVIDUAL", "JOINT", "INHERITED", "OTHER"]
    owner_count: int = Field(1, ge=1, le=50)
    owners: list[OwnerIn] = Field(default_factory=list, max_length=50)
    road_access: bool | None = None
    water_availability: bool | None = None
    electricity_availability: bool | None = None
    estimated_market_value: Decimal | None = Field(None, ge=0, max_digits=18, decimal_places=2)
    has_existing_mortgage: bool = False
    has_legal_dispute: bool = False


class SaleIn(Base):
    expected_selling_price: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    price_negotiable: bool = True
    ownership_document_available: bool = False
    patta_available: bool | None = None
    chitta_available: bool | None = None
    encumbrance_certificate_available: bool | None = None
    title_deed_available: bool | None = None
    additional_information: str | None = Field(None, max_length=3000)


class LoanIn(Base):
    funding_route: Literal["DIRECT", "EXTERNAL", "EITHER"]
    required_loan_amount: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    loan_purpose: str = Field(min_length=3, max_length=1000)
    preferred_tenure_months: int | None = Field(None, gt=0, le=600)
    occupation: str | None = Field(None, max_length=100)
    monthly_income_range: str | None = Field(None, max_length=50)
    existing_loan_details: str | None = Field(None, max_length=2000)
    ownership_document_available: bool = False
    additional_information: str | None = Field(None, max_length=3000)


class ApplicationCreate(Base):
    application_type: Literal["LAND_SELL", "LAND_LOAN"]
    property: PropertyIn
    sale: SaleIn | None = None
    loan: LoanIn | None = None
    consent_data_processing: bool
    consent_external_sharing: bool = False

    @model_validator(mode="after")
    def check(self):
        if not self.consent_data_processing:
            raise ValueError("Consent to data processing is required")
        if self.application_type == "LAND_SELL" and not self.sale:
            raise ValueError("Sale details are required")
        if self.application_type == "LAND_LOAN":
            if not self.loan:
                raise ValueError("Loan details are required")
            if self.loan.funding_route in ("EXTERNAL", "EITHER") and not self.consent_external_sharing:
                raise ValueError("Consent to share your details with an external lender is required for this option")
        if self.property.ownership_type == "JOINT" and self.property.owner_count < 2:
            raise ValueError("Joint ownership needs at least two owners")
        return self


class StatusUpdate(Base):
    status: Status
    remarks: str | None = Field(None, max_length=2000)
    notify_user: bool = True


class NoteIn(Base):
    note: str = Field(min_length=1, max_length=5000)


class ContactIn(Base):
    contact_method: Literal["PHONE", "EMAIL", "WHATSAPP", "IN_PERSON", "OTHER"]
    summary: str = Field(min_length=1, max_length=5000)


class FollowUpIn(Base):
    reminder_at: str
    description: str = Field(min_length=1, max_length=1000)


class ReferralIn(Base):
    referral_type: Literal["BUYER", "LENDER"]
    partner_name: str = Field(min_length=2, max_length=150)
    partner_contact: str | None = Field(None, max_length=500)
    notes: str | None = Field(None, max_length=2000)


class ReferralUpdate(Base):
    referral_status: Literal["PENDING", "SENT", "ACCEPTED", "DECLINED", "COMPLETED"]
    notes: str | None = Field(None, max_length=2000)


class UserActive(Base):
    is_active: bool


class DocVerify(Base):
    verification_status: Literal["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED"]


class ContactFormIn(Base):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str | None = Field(None, max_length=20)
    reference: str | None = Field(None, max_length=40)
    message: str = Field(min_length=10, max_length=3000)
    website: str | None = Field(None, max_length=200)  # honeypot: real visitors leave it empty

    _p = field_validator("phone")(lambda cls, v: clean_phone(v) if v else None)
