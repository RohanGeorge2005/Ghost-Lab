import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Room(Base):
    __tablename__ = "rooms"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(120), nullable=False)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    room_code_hash = Column(String(64), unique=True, nullable=False, index=True)
    transfer_mode = Column(String(16), nullable=False, default="auto")  # cloud | p2p | auto
    status = Column(String(16), nullable=False, default="active")  # active | closed | expired
    max_members = Column(Integer, nullable=False, default=5)
    allow_guests = Column(Boolean, nullable=False, default=True)
    allow_member_uploads = Column(Boolean, nullable=False, default=True)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    members = relationship("RoomMember", back_populates="room", cascade="all, delete-orphan")
    devices = relationship("Device", back_populates="room", cascade="all, delete-orphan")


class RoomMember(Base):
    __tablename__ = "room_members"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    room_id = Column(String(36), ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    display_name = Column(String(80), nullable=False, default="Guest")
    role = Column(String(16), nullable=False, default="member")  # owner | member | guest
    joined_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    revoked_at = Column(DateTime(timezone=True), nullable=True)

    room = relationship("Room", back_populates="members")

    __table_args__ = (
        Index("ix_room_members_room_user", "room_id", "user_id"),
    )


class Device(Base):
    __tablename__ = "devices"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    room_id = Column(String(36), ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    member_id = Column(String(36), ForeignKey("room_members.id", ondelete="CASCADE"), nullable=True)
    device_name = Column(String(120), nullable=False, default="Web Browser")
    connection_status = Column(String(16), nullable=False, default="online")
    last_seen = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    room = relationship("Room", back_populates="devices")
