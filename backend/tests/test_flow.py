import os
import re

os.environ.update(APP_ENV="test", DATABASE_URL="sqlite:///./test.db", LOCAL_STORAGE_DIR="./test_storage")
if os.path.exists("test.db"):
    os.remove("test.db")

import pytest  # noqa: E402
import pyotp  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.db import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, EmailOutbox, User  # noqa: E402
from app.security import decrypt_secret  # noqa: E402

Base.metadata.create_all(engine)


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    from app import security
    security._hits.clear()  # tests share one process, so start each with empty in-memory counters
    yield


PW = "a-long-password-1"
PROPERTY = {"state": "Tamil Nadu", "district": "Madurai", "village": "Melur", "land_area": "2.5",
            "area_unit": "ACRE", "land_type": "AGRICULTURAL", "ownership_type": "INDIVIDUAL"}


def make_client():
    return TestClient(app, base_url="http://testserver")


def client_from(ip):
    """A client with its own network address. (The pinned Starlette's TestClient has no `client` option.)"""
    async def from_ip(scope, receive, send):
        await app({**scope, "client": (ip, 5000)}, receive, send)
    return TestClient(from_ip)


def register_and_login(c, email):
    r = c.post("/api/v1/auth/register", json={"full_name": "Test User", "email": email, "phone": "9876543210",
                                              "password": PW, "consent": True})
    assert r.status_code == 201, r.text
    assert c.post("/api/v1/auth/login", json={"email": email, "password": PW}).status_code == 403  # unverified
    with SessionLocal() as db:
        mail = db.scalars(select(EmailOutbox).where(EmailOutbox.recipient_email == email)).first()
        token = re.search(r"token=([\w\-]+)", mail.body_html).group(1)
    assert c.post("/api/v1/auth/verify-email", json={"token": token}).status_code == 200
    assert c.post("/api/v1/auth/verify-email", json={"token": token}).status_code == 400  # single use
    r = c.post("/api/v1/auth/login", json={"email": email, "password": PW})
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["csrf_token"]}


def test_full_flow():
    a, b, admin = make_client(), make_client(), make_client()
    ha = register_and_login(a, "a@example.com")
    hb = register_and_login(b, "b@example.com")

    payload = {"application_type": "LAND_SELL", "property": PROPERTY, "consent_data_processing": True,
               "sale": {"expected_selling_price": "2500000"}}
    assert a.post("/api/v1/applications", json=payload).status_code == 403  # missing CSRF header
    r = a.post("/api/v1/applications", json=payload, headers=ha)
    assert r.status_code == 201, r.text
    app_id = r.json()["id"]
    assert r.json()["application_number"].startswith("LAND-")

    bad = {**payload, "property": {**PROPERTY, "land_area": "0"}}
    assert a.post("/api/v1/applications", json=bad, headers=ha).status_code == 422
    loan = {"application_type": "LAND_LOAN", "property": PROPERTY, "consent_data_processing": True,
            "loan": {"funding_route": "EXTERNAL", "required_loan_amount": "500000", "loan_purpose": "Business"}}
    assert a.post("/api/v1/applications", json=loan, headers=ha).status_code == 422  # needs sharing consent

    # IDOR: user B cannot see or withdraw A's application
    assert b.get(f"/api/v1/applications/{app_id}").status_code == 404
    assert b.post(f"/api/v1/applications/{app_id}/withdraw", headers=hb).status_code == 404
    assert len(b.get("/api/v1/applications").json()) == 0
    assert a.get(f"/api/v1/applications/{app_id}").status_code == 200
    assert "notes" not in a.get(f"/api/v1/applications/{app_id}").json()

    # normal user cannot reach admin API
    assert a.get("/api/v1/admin/applications").status_code == 403
    assert make_client().get("/api/v1/admin/applications").status_code == 401

    # document upload: real PNG accepted, disguised file rejected, other user cannot download
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    r = a.post(f"/api/v1/applications/{app_id}/documents", headers=ha, data={"document_type": "PHOTO"},
               files={"file": ("x.png", png, "image/png")})
    assert r.status_code == 201, r.text
    doc_id = r.json()["id"]
    assert a.post(f"/api/v1/applications/{app_id}/documents", headers=ha, data={"document_type": "PHOTO"},
                  files={"file": ("x.png", b"<script>alert(1)</script>", "image/png")}).status_code == 415
    assert b.get(f"/api/v1/documents/{doc_id}/download").status_code == 404
    assert a.get(f"/api/v1/documents/{doc_id}/download").status_code == 200

    # admin with MFA
    import app.scripts.create_admin as ca
    os.environ.update(ADMIN_EMAIL="owner@example.com", ADMIN_PASSWORD="owner-password-123")
    ca.main()
    with SessionLocal() as db:
        secret = decrypt_secret(db.scalar(select(User).where(User.email == "owner@example.com")).mfa_secret_enc)
    login = {"email": "owner@example.com", "password": "owner-password-123"}
    assert admin.post("/api/v1/auth/admin/login", json=login).status_code == 401  # mfa required
    assert admin.post("/api/v1/auth/admin/login", json={**login, "mfa_code": "000000"}).status_code == 401
    r = admin.post("/api/v1/auth/admin/login", json={**login, "mfa_code": pyotp.TOTP(secret).now()})
    assert r.status_code == 200, r.text
    h = {"X-CSRF-Token": r.json()["csrf_token"]}

    r = admin.get("/api/v1/admin/applications?q=melur")
    assert r.json()["total"] == 1
    r = admin.patch(f"/api/v1/admin/applications/{app_id}/status", headers=h,
                    json={"status": "UNDER_REVIEW", "remarks": "Looking at it"})
    assert r.status_code == 200 and len(r.json()["history"]) == 2
    assert admin.post(f"/api/v1/admin/applications/{app_id}/notes", headers=h, json={"note": "Private"}).status_code == 201
    assert "Private" not in a.get(f"/api/v1/applications/{app_id}").text  # users never see internal notes
    assert admin.post(f"/api/v1/admin/applications/{app_id}/referrals", headers=h,
                      json={"referral_type": "BUYER", "partner_name": "Acme"}).status_code == 409  # no consent
    assert "=" not in admin.get("/api/v1/admin/applications-export.csv").text.split("\n")[1].split(",")[0]
    assert a.post(f"/api/v1/applications/{app_id}/withdraw", headers=ha).status_code == 200


def test_contact_form():
    c = make_client()
    good = {"name": "Ravi Kumar", "email": "ravi@example.com", "message": "Is my plot in Hosur eligible?"}
    assert c.post("/api/v1/contact", json=good).status_code == 202
    with SessionLocal() as db:
        rows = db.scalars(select(EmailOutbox).where(EmailOutbox.template_name == "contact_form")).all()
        assert len(rows) == 1 and "Ravi Kumar" in rows[0].body_html
    assert c.post("/api/v1/contact", json={**good, "website": "http://spam.example"}).status_code == 202
    with SessionLocal() as db:  # honeypot: nothing new queued
        assert len(db.scalars(select(EmailOutbox).where(EmailOutbox.template_name == "contact_form")).all()) == 1
    assert c.post("/api/v1/contact", json={**good, "message": "short"}).status_code == 422
    assert c.post("/api/v1/contact", json={**good, "email": "not-an-email"}).status_code == 422


def test_dashboard_weekly_trend():
    import os as _os
    c = make_client()
    _os.environ.update(ADMIN_EMAIL="owner2@example.com", ADMIN_PASSWORD="owner-password-456")
    import app.scripts.create_admin as ca2
    ca2.main()
    with SessionLocal() as db:
        secret = decrypt_secret(db.scalar(select(User).where(User.email == "owner2@example.com")).mfa_secret_enc)
    r = c.post("/api/v1/auth/admin/login", json={"email": "owner2@example.com", "password": "owner-password-456", "mfa_code": pyotp.TOTP(secret).now()})
    assert r.status_code == 200, r.text
    d = c.get("/api/v1/admin/dashboard").json()
    assert len(d["weekly"]) == 8 and all("count" in w for w in d["weekly"])
    assert sum(w["count"] for w in d["weekly"]) == d["total"]  # all test applications are recent


def _make_admin(email, password):
    import os as _o
    _o.environ.update(ADMIN_EMAIL=email, ADMIN_PASSWORD=password)
    import app.scripts.create_admin as ca3
    ca3.main()
    with SessionLocal() as db:
        return decrypt_secret(db.scalar(select(User).where(User.email == email)).mfa_secret_enc)


def test_staff_signin_is_separate_and_locks_out():
    secret = _make_admin("owner3@example.com", "owner-password-789")
    c = make_client()
    # the public sign-in never works for a staff account, even with the right password
    r = c.post("/api/v1/auth/login", json={"email": "owner3@example.com", "password": "owner-password-789"})
    assert r.status_code == 401 and c.get("/api/v1/auth/me").status_code == 401
    # staff endpoint: correct password but no code -> asks for the code (not counted as a failure)
    good = {"email": "owner3@example.com", "password": "owner-password-789"}
    assert c.post("/api/v1/auth/admin/login", json=good).status_code == 401
    # five wrong codes lock the account, even for the correct code afterwards
    for _ in range(5):
        assert c.post("/api/v1/auth/admin/login", json={**good, "mfa_code": "000000"}).status_code == 401
    r = c.post("/api/v1/auth/admin/login", json={**good, "mfa_code": pyotp.TOTP(secret).now()})
    assert r.status_code == 429, r.text
    with SessionLocal() as db:  # the owner is emailed when the lock happens
        assert any("locked" in m.subject.lower() for m in db.scalars(select(EmailOutbox).where(EmailOutbox.template_name == "security_alert")))


def test_admin_ip_allowlist_and_audit_trail():
    from app.config import settings as cfg
    secret = _make_admin("owner4@example.com", "owner-password-000")
    c = make_client()
    cred = {"email": "owner4@example.com", "password": "owner-password-000"}
    r = c.post("/api/v1/auth/admin/login", json={**cred, "mfa_code": pyotp.TOTP(secret).now()})
    assert r.status_code == 200, r.text
    audit = c.get("/api/v1/admin/audit").json()
    assert audit["admin_logins_24h"] >= 1 and any(i["action"] == "login.success" and i["admin"] for i in audit["items"])
    cfg.admin_allowed_ips = "203.0.113.9"  # an address that is not the test client
    try:
        assert c.get("/api/v1/admin/applications").status_code == 403           # existing session is refused too
        assert make_client().post("/api/v1/auth/admin/login", json={**cred, "mfa_code": "123456"}).status_code == 403
    finally:
        cfg.admin_allowed_ips = ""
    assert c.get("/api/v1/admin/applications").status_code == 200


def test_decline_notifies_applicant_and_blocks_withdrawal():
    secret = _make_admin("owner5@example.com", "owner-password-555")
    a, adm = make_client(), make_client()
    ha = register_and_login(a, "decline@example.com")
    r = a.post("/api/v1/applications", json={"application_type": "LAND_SELL", "property": PROPERTY, "consent_data_processing": True, "sale": {"expected_selling_price": "100000"}}, headers=ha)
    app_id = r.json()["id"]
    r = adm.post("/api/v1/auth/admin/login", json={"email": "owner5@example.com", "password": "owner-password-555", "mfa_code": pyotp.TOTP(secret).now()})
    h = {"X-CSRF-Token": r.json()["csrf_token"]}
    r = adm.patch(f"/api/v1/admin/applications/{app_id}/status", headers=h, json={"status": "REJECTED", "remarks": "Outside the areas we work in"})
    assert r.status_code == 200 and r.json()["status"] == "REJECTED"
    with SessionLocal() as db:
        mail = [m for m in db.scalars(select(EmailOutbox).where(EmailOutbox.recipient_email == "decline@example.com", EmailOutbox.template_name == "status_update"))][-1]
        assert "not able to take this inquiry forward" in mail.body_html and "Outside the areas we work in" in mail.body_html
    assert a.get(f"/api/v1/applications/{app_id}").json()["status"] == "REJECTED"
    assert a.post(f"/api/v1/applications/{app_id}/withdraw", headers=ha).status_code == 409


# ---------------------------------------------------------------- review fixes
def _admin(email, password):
    secret = _make_admin(email, password)
    c = make_client()
    r = c.post("/api/v1/auth/admin/login", json={"email": email, "password": password, "mfa_code": pyotp.TOTP(secret).now()})
    assert r.status_code == 200, r.text
    return c, {"X-CSRF-Token": r.json()["csrf_token"]}


LOAN = {"application_type": "LAND_LOAN", "property": PROPERTY, "consent_data_processing": True, "consent_external_sharing": True,
        "loan": {"funding_route": "EXTERNAL", "required_loan_amount": "500000", "loan_purpose": "Business"}}


def test_admin_crud_endpoints_all_work():
    """Every admin action, end to end. (A duplicated schema once broke 'Log a contact' without any test noticing.)"""
    from datetime import datetime, timedelta, timezone
    adm, h = _admin("crud-owner@example.com", "owner-password-crud1")
    u = make_client(); hu = register_and_login(u, "crud@example.com")
    app_id = u.post("/api/v1/applications", json={**LOAN, "property": {**PROPERTY, "has_legal_dispute": True}}, headers=hu).json()["id"]
    base = f"/api/v1/admin/applications/{app_id}"

    r = adm.post(f"{base}/contacts", headers=h, json={"contact_method": "PHONE", "summary": "Spoke to the applicant"})
    assert r.status_code == 201, r.text
    assert r.json()["contacts"][0]["summary"] == "Spoke to the applicant"
    assert adm.post(f"{base}/notes", headers=h, json={"note": "Internal only"}).status_code == 201

    when = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    r = adm.post(f"{base}/follow-ups", headers=h, json={"reminder_at": when, "description": "Ring back"})
    assert r.status_code == 201, r.text
    fid = r.json()["follow_ups"][0]["id"]
    assert any(f["id"] == fid for f in adm.get("/api/v1/admin/follow-ups").json())
    assert adm.post(f"/api/v1/admin/follow-ups/{fid}/complete", headers=h).status_code == 200
    assert adm.get("/api/v1/admin/follow-ups").json() == []

    assert adm.post(f"{base}/referrals", headers=h, json={"referral_type": "BUYER", "partner_name": "Wrong Type Ltd"}).status_code == 422
    r = adm.post(f"{base}/referrals", headers=h, json={"referral_type": "LENDER", "partner_name": "Acme Finance"})
    assert r.status_code == 201, r.text
    rid = r.json()["referrals"][0]["id"]
    assert adm.patch(f"/api/v1/admin/referrals/{rid}", headers=h, json={"referral_status": "SENT"}).status_code == 200
    assert adm.get("/api/v1/admin/referrals").json()[0]["referral_status"] == "SENT"

    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    doc = u.post(f"/api/v1/applications/{app_id}/documents", headers=hu, data={"document_type": "PHOTO"}, files={"file": ("a.png", png, "image/png")}).json()["id"]
    assert adm.patch(f"/api/v1/admin/documents/{doc}", headers=h, json={"verification_status": "VERIFIED"}).status_code == 200
    assert adm.get(f"/api/v1/admin/documents/{doc}/download").status_code == 200

    assert "Application" in adm.get("/api/v1/admin/applications-export.csv").text.splitlines()[0]
    found = adm.get("/api/v1/admin/applications?q=crud@example").json()
    assert found["total"] == 1
    assert (found["items"][0]["has_legal_dispute"], found["items"][0]["has_existing_mortgage"]) == (True, False)  # shown as warnings in the list
    assert adm.get("/api/v1/admin/dashboard").json()["total"] >= 1

    users = adm.get("/api/v1/admin/users?q=crud@example").json()
    uid = users[0]["id"]
    assert adm.patch(f"/api/v1/admin/users/{uid}", headers=h, json={"is_active": False}).status_code == 200
    assert u.get("/api/v1/applications").status_code == 401  # their session is ended
    assert make_client().post("/api/v1/auth/login", json={"email": "crud@example.com", "password": PW}).status_code == 401


def test_register_does_not_reveal_existing_accounts():
    first = make_client(); register_and_login(first, "dup@example.com")
    c = make_client()
    dup = c.post("/api/v1/auth/register", json={"full_name": "Someone Else", "email": "dup@example.com", "phone": "9876543211", "password": PW, "consent": True})
    new = c.post("/api/v1/auth/register", json={"full_name": "Brand New", "email": "brand-new@example.com", "phone": "9876543212", "password": PW, "consent": True})
    assert dup.status_code == 201 and new.status_code == 201 and dup.json() == new.json()  # identical replies
    with SessionLocal() as db:
        assert len(db.scalars(select(User).where(User.email == "dup@example.com")).all()) == 1  # nothing was overwritten
        mails = [m for m in db.scalars(select(EmailOutbox).where(EmailOutbox.recipient_email == "dup@example.com")) if m.template_name == "already_registered"]
        assert len(mails) == 1  # the real owner is told by email instead


def test_non_ascii_csrf_header_is_refused_not_a_server_error():
    c = make_client(); register_and_login(c, "csrf@example.com")
    r = c.post("/api/v1/applications", json=LOAN, headers={"X-CSRF-Token": "caf\xe9".encode("latin-1")})
    assert r.status_code == 403


def test_closed_applications_take_no_uploads_and_withdrawal_is_audited():
    from app.models import AuditLog
    adm, h = _admin("closed-owner@example.com", "owner-password-clos1")
    u = make_client(); hu = register_and_login(u, "closed@example.com")
    app_id = u.post("/api/v1/applications", json=LOAN, headers=hu).json()["id"]
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    assert u.post(f"/api/v1/applications/{app_id}/documents", headers=hu, data={"document_type": "PHOTO"}, files={"file": ("a.png", png, "image/png")}).status_code == 201
    assert adm.patch(f"/api/v1/admin/applications/{app_id}/status", headers=h, json={"status": "REJECTED", "remarks": "No"}).status_code == 200
    r = u.post(f"/api/v1/applications/{app_id}/documents", headers=hu, data={"document_type": "PHOTO"}, files={"file": ("b.png", png, "image/png")})
    assert r.status_code == 409  # the server refuses, not just the button
    other = make_client(); ho = register_and_login(other, "withdraw@example.com")
    wid = other.post("/api/v1/applications", json=LOAN, headers=ho).json()["id"]
    assert other.post(f"/api/v1/applications/{wid}/withdraw", headers=ho).status_code == 200
    with SessionLocal() as db:
        who = db.scalar(select(User).where(User.email == "withdraw@example.com"))
        rows = db.scalars(select(AuditLog).where(AuditLog.action == "application.status_changed", AuditLog.resource_id == wid)).all()
        assert rows and rows[-1].actor_id == who.id  # the applicant is recorded as the actor


def test_client_ip_trusts_only_the_proxies_you_configured():
    from starlette.requests import Request
    from app.config import settings as cfg
    from app.security import client_ip

    def req(xff=None, peer="10.0.0.1"):
        hdrs = [(b"x-forwarded-for", xff.encode())] if xff else []
        return Request({"type": "http", "headers": hdrs, "client": (peer, 1234), "method": "GET", "path": "/"})

    old = cfg.trusted_proxy_hops
    try:
        cfg.trusted_proxy_hops = 0
        assert client_ip(req("1.1.1.1, 2.2.2.2")) == "10.0.0.1"                  # header ignored when no proxy is trusted
        cfg.trusted_proxy_hops = 1
        assert client_ip(req("6.6.6.6, 203.0.113.9")) == "203.0.113.9"           # a forged left-hand entry is ignored
        assert client_ip(req(None)) == "10.0.0.1"
        cfg.trusted_proxy_hops = 2
        assert client_ip(req("6.6.6.6, 203.0.113.9, 172.16.0.5")) == "203.0.113.9"
        assert client_ip(req("172.16.0.5")) == "10.0.0.1"                         # fewer entries than proxies: use the peer
    finally:
        cfg.trusted_proxy_hops = old


def test_lockout_is_per_network_and_a_global_ceiling_stops_distributed_attacks():
    from app.config import settings as cfg
    secret = _make_admin("owner7@example.com", "owner-password-777")
    good = {"email": "owner7@example.com", "password": "owner-password-777"}
    login = "/api/v1/auth/admin/login"
    attacker = client_from("198.51.100.7"); owner = client_from("203.0.113.5")
    for _ in range(5):
        assert attacker.post(login, json={**good, "mfa_code": "000000"}).status_code == 401
    assert attacker.post(login, json={**good, "mfa_code": pyotp.TOTP(secret).now()}).status_code == 429   # the attacker's network is locked
    assert owner.post(login, json={**good, "mfa_code": pyotp.TOTP(secret).now()}).status_code == 200       # the real owner is not
    old = cfg.login_global_ceiling
    cfg.login_global_ceiling = 8
    try:
        s2 = _make_admin("owner8@example.com", "owner-password-888"); g2 = {"email": "owner8@example.com", "password": "owner-password-888"}
        for i in range(8):
            client_from(f"192.0.2.{i + 10}").post(login, json={**g2, "mfa_code": "000000"})  # one failure from each of 8 networks
        r = client_from("192.0.2.200").post(login, json={**g2, "mfa_code": pyotp.TOTP(s2).now()})
        assert r.status_code == 429  # a distributed attack locks the account for everyone
    finally:
        cfg.login_global_ceiling = old


def test_outbox_claiming_never_hands_the_same_email_to_two_workers():
    from datetime import datetime, timezone
    from app.models import EmailOutbox as Box
    from app.services.emails import claim_outbox, queue_email
    with SessionLocal() as db:
        queue_email(db, "claim@example.com", "s", "<p>x</p>", "claim_test"); db.commit()
    with SessionLocal() as w1, SessionLocal() as w2:
        a = claim_outbox(w1); b = claim_outbox(w2)
    assert not set(a) & set(b)
    with SessionLocal() as db:
        row = db.scalar(select(Box).where(Box.template_name == "claim_test"))
        assert row.attempt_count == 1 and row.scheduled_at.replace(tzinfo=timezone.utc) > datetime.now(timezone.utc)  # leased


def test_production_config_check_rejects_example_and_missing_values():
    import secrets
    from app.config import Settings
    ok = dict(app_env="production", database_url="postgresql://u:p@h/db", email_provider_api_key="key", storage_url="https://x.supabase.co",
              storage_service_key="svc", frontend_url="https://acreline.in", admin_notification_email="owner@acreline.in", _env_file=None)
    assert Settings(**ok, mfa_encryption_key=secrets.token_urlsafe(48)).production_problems() == []
    for weak in ("generate-a-long-random-string", "change-me-too", "short"):
        assert any("MFA_ENCRYPTION_KEY" in p for p in Settings(**ok, mfa_encryption_key=weak).production_problems())
    assert len(Settings(app_env="production", _env_file=None).production_problems()) >= 5  # a bare install is refused loudly


def test_daily_submission_cap():
    u = make_client(); h = register_and_login(u, "cap@example.com")
    for _ in range(10):
        assert u.post("/api/v1/applications", json=LOAN, headers=h).status_code == 201
    assert u.post("/api/v1/applications", json=LOAN, headers=h).status_code == 429


def test_password_reset_kills_older_reset_links():
    c = client_from("10.9.9.9")
    register_and_login(c, "reset@example.com")
    for _ in range(2):
        assert c.post("/api/v1/auth/forgot-password", json={"email": "reset@example.com"}).status_code == 200
    with SessionLocal() as db:
        older, newer = [re.search(r"token=([\w\-]+)", m.body_html).group(1) for m in db.scalars(
            select(EmailOutbox).where(EmailOutbox.recipient_email == "reset@example.com",
                                      EmailOutbox.template_name == "reset_password"))]
    assert c.post("/api/v1/auth/reset-password", json={"token": newer, "password": "another-long-password-2"}).status_code == 200
    assert c.post("/api/v1/auth/reset-password", json={"token": older, "password": "another-long-password-3"}).status_code == 400
