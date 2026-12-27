from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    app_name: str = "Acreline"
    database_url: str = "sqlite:///./dev.db"
    mfa_encryption_key: str = "change-me-too"
    frontend_url: str = "http://localhost:5173"
    cookie_samesite: str = "lax"  # use "none" only if frontend and API are on different sites
    cookie_domain: str | None = None
    session_hours: int = 12
    admin_session_hours: int = 4
    admin_allowed_ips: str = ""  # optional comma-separated list; empty means any network may attempt a staff sign-in
    login_lockout_attempts: int = 5
    login_lockout_minutes: int = 30
    login_global_ceiling: int = 30  # failed staff sign-ins across ALL networks that lock the account for everyone
    trusted_proxy_hops: int = 0  # how many reverse proxies sit in front (Render = 1, Cloudflare + Render = 2)
    email_provider_api_key: str = ""
    email_from: str = "Acreline <onboarding@resend.dev>"
    admin_notification_email: str = "owner@example.com"
    storage_url: str = ""
    storage_service_key: str = ""
    storage_bucket: str = "property-documents"
    local_storage_dir: str = "./storage_local"

    def production_problems(self) -> list[str]:
        """Settings that would make a live site unsafe or silently broken. Empty list means fine."""
        p: list[str] = []
        k = self.mfa_encryption_key
        if len(k) < 32 or any(w in k.lower() for w in ("change-me", "generate", "example", "placeholder")):
            p.append("MFA_ENCRYPTION_KEY must be a random string of at least 32 characters, not the example value")
        if self.database_url.startswith("sqlite"):
            p.append("DATABASE_URL must point to PostgreSQL, not the local SQLite file")
        if not self.email_provider_api_key:
            p.append("EMAIL_PROVIDER_API_KEY is not set, so no emails (including verification links) would be sent")
        if not (self.storage_url and self.storage_service_key):
            p.append("STORAGE_URL and STORAGE_SERVICE_KEY are not set, so uploaded files would be lost on the next deploy")
        if not self.frontend_url.startswith("https://"):
            p.append("FRONTEND_URL must be an https:// address")
        if self.admin_notification_email.endswith("@example.com") or self.admin_notification_email.endswith("@yourdomain.com"):
            p.append("ADMIN_NOTIFICATION_EMAIL is still a placeholder, so staff alerts would go nowhere")
        return p

    def admin_ips(self) -> list[str]:
        return [x.strip() for x in self.admin_allowed_ips.split(",") if x.strip()]

    @property
    def is_prod(self) -> bool:
        return self.app_env == "production"


settings = Settings()
