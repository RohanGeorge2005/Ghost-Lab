from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class UploadSessionRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    file_size: int = Field(gt=0)
    checksum: Optional[str] = Field(default=None, max_length=128)

    @field_validator("filename")
    @classmethod
    def sanitize_filename(cls, v: str) -> str:
        # Strip path components
        cleaned = v.replace("\\", "/").split("/")[-1].strip()
        if not cleaned or cleaned in {".", ".."}:
            raise ValueError("Invalid filename.")
        return cleaned


class UploadSessionResponse(BaseModel):
    file_id: str
    storage_key: str
    upload_url: str
    storage_backend: str
    chunk_size_bytes: int = 5 * 1024 * 1024
    expires_in_seconds: int


class UploadCompleteRequest(BaseModel):
    file_id: str
    checksum: Optional[str] = Field(default=None, max_length=128)


class FileResponse(BaseModel):
    id: str
    room_id: str
    uploader_id: Optional[str]
    original_filename: str
    mime_type: str
    file_size: int
    checksum: Optional[str]
    upload_status: str
    expires_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class DownloadUrlResponse(BaseModel):
    file_id: str
    filename: str
    download_url: str
    transfer_id: str
    expires_in_seconds: int


class TransferResponse(BaseModel):
    id: str
    file_id: str
    receiver_id: Optional[str]
    transfer_method: Literal["cloud", "p2p_direct", "p2p_turn"]
    status: str
    started_at: datetime
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
