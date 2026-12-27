import asyncio
import logging

from .db import SessionLocal
from .services.emails import process_outbox, queue_due_followups

log = logging.getLogger("worker")


def _tick() -> None:
    with SessionLocal() as db:
        queue_due_followups(db)
        process_outbox(db)


async def run_forever(interval: int = 20) -> None:
    """In-process worker: sends queued emails and follow-up reminders. Runs on the API instance."""
    while True:
        try:
            await asyncio.to_thread(_tick)
        except Exception:
            log.exception("worker tick failed")
        await asyncio.sleep(interval)
