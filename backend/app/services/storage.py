from pathlib import Path

import httpx

from ..config import settings

ALLOWED = {  # mime -> (extension, magic-byte prefixes)
    "image/jpeg": ("jpg", (b"\xff\xd8\xff",)),
    "image/png": ("png", (b"\x89PNG\r\n\x1a\n",)),
    "image/webp": ("webp", (b"RIFF",)),
    "application/pdf": ("pdf", (b"%PDF-",)),
}
MAX_BYTES = 10 * 1024 * 1024


def detect_mime(data: bytes) -> str | None:
    for mime, (_, magics) in ALLOWED.items():
        if any(data.startswith(m) for m in magics):
            if mime == "image/webp" and data[8:12] != b"WEBP":
                continue
            return mime
    return None


def _remote() -> bool:
    return bool(settings.storage_url and settings.storage_service_key)


def _headers() -> dict:
    return {"Authorization": f"Bearer {settings.storage_service_key}", "apikey": settings.storage_service_key}


def save(key: str, data: bytes, mime: str) -> None:
    if _remote():
        r = httpx.post(f"{settings.storage_url}/storage/v1/object/{settings.storage_bucket}/{key}",
                       headers={**_headers(), "Content-Type": mime}, content=data, timeout=60)
        r.raise_for_status()
    else:
        p = Path(settings.local_storage_dir) / key
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)


def signed_url(key: str, seconds: int = 60) -> str | None:
    """Short-lived URL for remote storage; None means serve the local file instead."""
    if not _remote():
        return None
    r = httpx.post(f"{settings.storage_url}/storage/v1/object/sign/{settings.storage_bucket}/{key}",
                   headers=_headers(), json={"expiresIn": seconds}, timeout=15)
    r.raise_for_status()
    path = r.json()["signedURL"]
    return f"{settings.storage_url}/storage/v1{path}" if path.startswith("/object") else f"{settings.storage_url}{path}"


def local_path(key: str) -> Path:
    base = Path(settings.local_storage_dir).resolve()
    p = (base / key).resolve()
    if base not in p.parents:
        raise ValueError("bad key")
    return p
