import os
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse as FastAPIFileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.auth import get_current_user, get_current_user_optional
from app.api.rooms import get_guest_claims_optional
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.file import FileRecord, Transfer
from app.models.room import Room
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.file import (
    DownloadUrlResponse,
    FileResponse,
    TransferResponse,
    UploadCompleteRequest,
    UploadSessionRequest,
    UploadSessionResponse,
)
from app.services import room_service
from app.services.file_validation import validate_extension, validate_magic_bytes
from app.services.storage import StorageService, verify_local_token
from app.websocket.room_ws import ws_manager

router = APIRouter(prefix="/api", tags=["Files & Transfers"])
storage_service = StorageService()


@router.get("/rooms/{room_id}/files", response_model=List[FileResponse])
def list_room_files(
    room_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """List completed files in a room (authorized participants only)."""
    room, _ = room_service.authorize_room_member(room_id, current_user, guest_claims, db)
    files = (
        db.query(FileRecord)
        .filter(FileRecord.room_id == room.id, FileRecord.upload_status == "completed")
        .order_by(FileRecord.created_at.desc())
        .all()
    )
    return [FileResponse.model_validate(f) for f in files]


@router.post("/rooms/{room_id}/files/upload-session", response_model=UploadSessionResponse)
@limiter.limit("30/minute")
def create_upload_session(
    request: Request,
    room_id: str,
    payload: UploadSessionRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """Validate limits & file type, then issue a signed upload URL."""
    settings = get_settings()
    room, member = room_service.authorize_room_member(room_id, current_user, guest_claims, db)

    if member.role != "owner" and not room.allow_member_uploads:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Room owner has disabled uploads for participants.",
        )

    if payload.file_size > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.MAX_FILE_SIZE_MB} MB.",
        )

    try:
        ext, mime_type = validate_extension(payload.filename)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    # Enforce room file count & total storage limits
    active_files_q = db.query(FileRecord).filter(
        FileRecord.room_id == room.id,
        FileRecord.upload_status.in_(["pending", "completed"]),
    )
    file_count = active_files_q.count()
    if file_count >= settings.MAX_FILES_PER_ROOM:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Room file limit reached ({settings.MAX_FILES_PER_ROOM} files max).",
        )

    used_bytes = (
        db.query(func.coalesce(func.sum(FileRecord.file_size), 0))
        .filter(
            FileRecord.room_id == room.id,
            FileRecord.upload_status.in_(["pending", "completed"]),
        )
        .scalar()
        or 0
    )
    if used_bytes + payload.file_size > settings.max_room_storage_bytes:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Room storage limit exceeded ({settings.MAX_ROOM_STORAGE_MB} MB max).",
        )

    file_id = str(uuid.uuid4())
    storage_key = f"rooms/{room.id}/{file_id}{ext}"

    record = FileRecord(
        id=file_id,
        room_id=room.id,
        uploader_id=member.id,
        original_filename=payload.filename,
        storage_key=storage_key,
        mime_type=mime_type,
        file_size=payload.file_size,
        checksum=payload.checksum,
        expires_at=room.expires_at,
        upload_status="pending",
    )
    db.add(record)
    db.commit()

    upload_url = storage_service.create_signed_upload_url(storage_key, file_id, mime_type)
    return UploadSessionResponse(
        file_id=file_id,
        storage_key=storage_key,
        upload_url=upload_url,
        storage_backend=storage_service.backend,
        expires_in_seconds=settings.SIGNED_URL_EXPIRE_SECONDS,
    )


@router.put("/files/local-upload/{token}")
async def local_upload(
    token: str,
    request: Request,
    append: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    """Receive raw or chunked bytes for local private storage using a signed upload token."""
    claims = verify_local_token(token, "local_upload")
    if not claims:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired upload token.")

    file_id = claims.get("sub")
    storage_key = claims.get("storage_key")
    record = db.query(FileRecord).filter(FileRecord.id == file_id).first()
    if not record or record.upload_status == "deleted":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload session not found.")

    body = await request.body()
    if not body:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty upload payload.")

    settings = get_settings()
    if len(body) > settings.max_file_size_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Payload too large.")

    written_size = storage_service.write_local_bytes(storage_key, body, append=append)
    if written_size > settings.max_file_size_bytes:
        storage_service.delete_object(storage_key)
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File exceeds 500 MB limit.")

    return {"status": "ok", "bytes_written": written_size}


@router.post("/rooms/{room_id}/files/complete", response_model=FileResponse)
async def complete_upload(
    room_id: str,
    payload: UploadCompleteRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """Verify upload completion, magic-byte signature, and checksum."""
    room, _ = room_service.authorize_room_member(room_id, current_user, guest_claims, db)
    record = (
        db.query(FileRecord)
        .filter(FileRecord.id == payload.file_id, FileRecord.room_id == room.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File record not found.")

    if storage_service.backend == "local":
        info = storage_service.read_local_header_and_sha256(record.storage_key)
        if not info:
            record.upload_status = "failed"
            db.add(record)
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded object not found in storage.")

        header, actual_sha256, actual_size = info
        _, ext = os.path.splitext(record.original_filename.lower())
        if not validate_magic_bytes(ext, header):
            storage_service.delete_object(record.storage_key)
            record.upload_status = "failed"
            db.add(record)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File signature does not match its extension.",
            )

        expected_checksum = payload.checksum or record.checksum
        if expected_checksum and expected_checksum.lower() != actual_sha256.lower():
            storage_service.delete_object(record.storage_key)
            record.upload_status = "failed"
            db.add(record)
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Checksum verification failed.")

        record.checksum = actual_sha256
        record.file_size = actual_size
    elif payload.checksum:
        record.checksum = payload.checksum

    record.upload_status = "completed"
    db.add(record)
    db.commit()
    db.refresh(record)
    await ws_manager.broadcast(
        room.id,
        {
            "type": "room_update",
            "event": "file_added",
            "file_id": record.id,
            "filename": record.original_filename,
        },
    )
    return FileResponse.model_validate(record)


@router.get("/files/{file_id}/download", response_model=DownloadUrlResponse)
def get_download_url(
    file_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """Authorize participant & room expiry before issuing a short-lived download URL."""
    record = db.query(FileRecord).filter(FileRecord.id == file_id).first()
    if not record or record.upload_status != "completed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    room, member = room_service.authorize_room_member(record.room_id, current_user, guest_claims, db)

    transfer = Transfer(
        file_id=record.id,
        receiver_id=member.id,
        transfer_method="cloud",
        status="completed",
        completed_at=datetime.now(timezone.utc),
    )
    db.add(transfer)
    db.commit()
    db.refresh(transfer)

    settings = get_settings()
    url = storage_service.create_signed_download_url(
        record.storage_key, record.id, record.original_filename
    )
    return DownloadUrlResponse(
        file_id=record.id,
        filename=record.original_filename,
        download_url=url,
        transfer_id=transfer.id,
        expires_in_seconds=settings.SIGNED_URL_EXPIRE_SECONDS,
    )


@router.get("/files/local-download/{token}")
def local_download(token: str, db: Session = Depends(get_db)):
    """Stream a private local file using a short-lived signed download token."""
    claims = verify_local_token(token, "local_download")
    if not claims:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired download token.")

    file_id = claims.get("sub")
    record = db.query(FileRecord).filter(FileRecord.id == file_id).first()
    if not record or record.upload_status != "completed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not available.")

    room = db.query(Room).filter(Room.id == record.room_id).first()
    room_service.assert_room_active(room, db)

    path = storage_service.get_local_file_path(record.storage_key)
    if not path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing from storage.")

    return FastAPIFileResponse(
        path=path,
        filename=record.original_filename,
        media_type=record.mime_type,
    )


@router.delete("/files/{file_id}", response_model=MessageResponse)
async def delete_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a file from storage and mark deleted (room owner only)."""
    record = db.query(FileRecord).filter(FileRecord.id == file_id).first()
    if not record or record.upload_status == "deleted":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    room = db.query(Room).filter(Room.id == record.room_id).first()
    if not room or room.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the room owner can remove files.")

    storage_service.delete_object(record.storage_key)
    record.upload_status = "deleted"
    db.add(record)
    db.commit()
    await ws_manager.broadcast(
        room.id,
        {"type": "room_update", "event": "file_removed", "file_id": record.id},
    )
    return MessageResponse(message="File removed.")


@router.get("/rooms/{room_id}/transfers", response_model=List[TransferResponse])
def list_room_transfers(
    room_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """List transfer records for a room."""
    room, _ = room_service.authorize_room_member(room_id, current_user, guest_claims, db)
    transfers = (
        db.query(Transfer)
        .join(FileRecord, Transfer.file_id == FileRecord.id)
        .filter(FileRecord.room_id == room.id)
        .order_by(Transfer.started_at.desc())
        .all()
    )
    return [TransferResponse.model_validate(t) for t in transfers]


@router.get("/transfers/{transfer_id}", response_model=TransferResponse)
def get_transfer(
    transfer_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """Get a single transfer record (authorized room participants only)."""
    transfer = db.query(Transfer).filter(Transfer.id == transfer_id).first()
    if not transfer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
    record = db.query(FileRecord).filter(FileRecord.id == transfer.file_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    room_service.authorize_room_member(record.room_id, current_user, guest_claims, db)
    return TransferResponse.model_validate(transfer)
