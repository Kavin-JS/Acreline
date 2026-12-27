"""Local development helpers. Refuses to run in production.

  python -m app.scripts.dev_tools verify you@example.com   # mark an email as verified (skip the link)
  python -m app.scripts.dev_tools code admin@example.com   # print the current admin authenticator code
  python -m app.scripts.dev_tools users                    # list accounts
"""
import sys

import pyotp
from sqlalchemy import select

from ..config import settings
from ..db import SessionLocal
from ..models import User
from ..security import decrypt_secret


def main() -> None:
    if settings.is_prod:
        raise SystemExit("dev_tools is disabled in production.")
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    with SessionLocal() as db:
        if cmd == "users":
            for u in db.scalars(select(User)):
                print(f"{u.email:35} {u.role:6} verified={u.email_verified} mfa={u.mfa_enabled} active={u.is_active}")
            return
        if cmd in ("verify", "code") and len(sys.argv) > 2:
            u = db.scalar(select(User).where(User.email == sys.argv[2].lower()))
            if not u:
                raise SystemExit("No account with that email. Run: python -m app.scripts.dev_tools users")
            if cmd == "verify":
                u.email_verified = True
                db.commit()
                print(f"{u.email} is now verified.")
            else:
                if not u.mfa_secret_enc:
                    raise SystemExit("That account has no authenticator secret.")
                print(pyotp.TOTP(decrypt_secret(u.mfa_secret_enc)).now())
            return
    print(__doc__)


if __name__ == "__main__":
    main()
