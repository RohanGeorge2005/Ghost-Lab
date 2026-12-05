import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.file import FileRecord
from app.models.room import Room
from app.models.user import RevokedToken
from app.services.storage import StorageService

logger = logging.getLogger("ghostlab.cleanup")


def cleanup_expired_rooms(db: Session, storage: StorageService | None = None) -> dict:
    """
    Idempotent cleanup pass:
    1. Mark expired active rooms as 'expired'.
    2. Delete storage objects for all expired/closed rooms and mark files 'deleted'.
    3. Purge expired revoked JWT records.
    """
    storage = storage or StorageService()
    now = datetime.now(timezone.utc)
    rooms_expired = 0
    files_deleted = 0

    candidate_rooms = db.query(Room).filter(
        (Room.status.in_(["expired", "closed"])) | (Room.expires_at <= now)
    ).all()

    for room in candidate_rooms:
        if room.status == "active":
            room.status = "expired"
            db.add(room)
            rooms_expired += 1

        pending_or_active_files = (
            db.query(FileRecord)
            .filter(
                FileRecord.room_id == room.id,
                FileRecord.upload_status != "deleted",
            )
            .all()
        )
        for f in pending_or_active_files:
            for attempt in range(3):
                try:
                    storage.delete_object(f.storage_key)
                    f.upload_status = "deleted"
                    db.add(f)
                    files_deleted += 1
                    break
                except Exception as exc:
                    logger.warning(
                        "Cleanup retry %s failed for %s: %s",
                        attempt + 1,
                        f.storage_key,
                        exc,
                    )

    # Purge expired revoked tokens
    db.query(RevokedToken).filter(RevokedToken.expires_at < now).delete(synchronize_session=False)
    db.commit()
    return {"rooms_expired": rooms_expired, "files_deleted": files_deleted}


async def run_cleanup_loop(stop_event: asyncio.Event):
    """Background worker loop running cleanup_expired_rooms periodically."""
    settings = get_settings()
    storage = StorageService()
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            stats = cleanup_expired_rooms(db, storage)
            if stats["rooms_expired"] or stats["files_deleted"]:
                logger.info("Cleanup pass: %s", stats)
        except Exception as exc:
            logger.error("Cleanup worker error: %s", exc)
        finally:
            db.close()

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=settings.CLEANUP_INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            continue
