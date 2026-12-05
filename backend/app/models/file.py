import uuid
from datetime import datetime, timezone
from sqlalchemy import BigInteger, Column, DateTime, ForeignKey, String
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class FileRecord(Base):
    __tablename__ = "files"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    room_id = Column(String(36), ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    uploader_id = Column(String(36), ForeignKey("room_members.id", ondelete="SET NULL"), nullable=True)
    original_filename = Column(String(255), nullable=False)
    storage_key = Column(String(512), unique=True, nullable=False)
    mime_type = Column(String(128), nullable=False, default="application/octet-stream")
    file_size = Column(BigInteger, nullable=False)
    checksum = Column(String(128), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    upload_status = Column(String(24), nullable=False, default="pending")  # pending | completed | failed | deleted
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    transfers = relationship("Transfer", back_populates="file", cascade="all, delete-orphan")


class Transfer(Base):
    __tablename__ = "transfers"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    file_id = Column(String(36), ForeignKey("files.id", ondelete="CASCADE"), nullable=False, index=True)
    receiver_id = Column(String(36), ForeignKey("room_members.id", ondelete="SET NULL"), nullable=True)
    transfer_method = Column(String(24), nullable=False, default="cloud")  # cloud | p2p_direct | p2p_turn
    status = Column(String(24), nullable=False, default="initiated")  # initiated | in_progress | completed | failed
    started_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    file = relationship("FileRecord", back_populates="transfers")
