"""Create (or reset MFA for) the single owner account.

Usage:  python -m app.scripts.create_admin
Reads ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME / ADMIN_PHONE from the environment, or prompts.
Prints an otpauth:// URI: add it to an authenticator app (Google Authenticator, Authy, 1Password).
"""
import getpass
import os

import pyotp
from sqlalchemy import select

from ..db import SessionLocal, engine
from ..models import Base, User
from ..security import encrypt_secret, hash_password


def main() -> None:
    Base.metadata.create_all(engine)
    email = (os.getenv("ADMIN_EMAIL") or input("Admin email: ")).strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user and user.role != "ADMIN":
            raise SystemExit("That email belongs to a normal user account. Use a different email.")
        if user:
            new = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Account exists. New password (press Enter to keep the current one): ")
            if new:
                if len(new) < 12:
                    raise SystemExit("Password must be at least 12 characters.")
                user.password_hash = hash_password(new)
                print("Password updated.")
        if not user:
            password = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Admin password (min 12 chars): ")
            if len(password) < 12:
                raise SystemExit("Password must be at least 12 characters.")
            user = User(full_name=os.getenv("ADMIN_NAME", "Owner"), email=email,
                        phone=os.getenv("ADMIN_PHONE", "9000000000"), password_hash=hash_password(password),
                        role="ADMIN", email_verified=True)
            db.add(user)
        secret = pyotp.random_base32()
        user.mfa_secret_enc, user.mfa_enabled = encrypt_secret(secret), True
        db.commit()
    uri = pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name="Acreline Admin")
    print("\nAdmin ready. Add this to your authenticator app:\n", uri, "\nSecret:", secret)


if __name__ == "__main__":
    main()
