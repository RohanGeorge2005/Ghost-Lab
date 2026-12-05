from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, generate_room_code, hash_room_code
from app.models.room import Device, Room, RoomMember
from app.models.user import User
from app.schemas.room import (
    CreateRoomRequest,
    JoinRoomRequest,
    RoomMemberResponse,
    RoomResponse,
)


def ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g. from SQLite) to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def is_room_expired(room: Room) -> bool:
    return ensure_utc(room.expires_at) <= datetime.now(timezone.utc)


def assert_room_active(room: Optional[Room], db: Session) -> Room:
    """Verify room exists, is not closed, and is not expired."""
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found.",
        )
    if room.status == "closed":
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This room has been closed by its owner.",
        )
    if room.status == "expired" or is_room_expired(room):
        if room.status != "expired":
            room.status = "expired"
            db.add(room)
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This room has expired.",
        )
    return room


def build_room_response(room: Room, member: RoomMember, db: Session) -> RoomResponse:
    active_members = (
        db.query(RoomMember)
        .filter(RoomMember.room_id == room.id, RoomMember.revoked_at.is_(None))
        .order_by(RoomMember.joined_at.asc())
        .all()
    )
    return RoomResponse(
        id=room.id,
        name=room.name,
        owner_id=room.owner_id,
        transfer_mode=room.transfer_mode,
        status=room.status,
        max_members=room.max_members,
        allow_guests=room.allow_guests,
        allow_member_uploads=room.allow_member_uploads,
        expires_at=ensure_utc(room.expires_at),
        created_at=ensure_utc(room.created_at),
        members=[RoomMemberResponse.model_validate(m) for m in active_members],
        your_member_id=member.id,
        your_role=member.role,
    )


def create_room(payload: CreateRoomRequest, owner: User, db: Session) -> Tuple[Room, RoomMember, str]:
    settings = get_settings()
    # Generate unique high-entropy room code
    raw_code = ""
    code_hash = ""
    for _ in range(5):
        candidate = generate_room_code()
        candidate_hash = hash_room_code(candidate)
        if not db.query(Room).filter(Room.room_code_hash == candidate_hash).first():
            raw_code = candidate
            code_hash = candidate_hash
            break
    if not raw_code:
        raise HTTPException(status_code=500, detail="Failed to allocate unique room code.")

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=payload.expiry_minutes)

    room = Room(
        name=payload.name,
        owner_id=owner.id,
        room_code_hash=code_hash,
        transfer_mode=payload.transfer_mode,
        status="active",
        max_members=min(5, settings.MAX_ROOM_MEMBERS),
        allow_guests=payload.allow_guests,
        allow_member_uploads=payload.allow_member_uploads,
        expires_at=expires_at,
    )
    db.add(room)
    db.flush()

    owner_member = RoomMember(
        room_id=room.id,
        user_id=owner.id,
        display_name=owner.display_name,
        role="owner",
    )
    db.add(owner_member)
    db.flush()

    db.add(
        Device(
            user_id=owner.id,
            room_id=room.id,
            member_id=owner_member.id,
            device_name="Owner Browser",
            connection_status="online",
        )
    )
    db.commit()
    db.refresh(room)
    db.refresh(owner_member)
    return room, owner_member, raw_code


def join_room(
    payload: JoinRoomRequest,
    user: Optional[User],
    db: Session,
) -> Tuple[Room, RoomMember, Optional[str]]:
    settings = get_settings()
    code_hash = hash_room_code(payload.room_code)

    # Lock room row on dialects that support FOR UPDATE (PostgreSQL)
    query = db.query(Room).filter(Room.room_code_hash == code_hash)
    if db.bind and db.bind.dialect.name != "sqlite":
        query = query.with_for_update()
    room = query.first()

    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid room code.",
        )

    assert_room_active(room, db)

    if not user and not room.allow_guests:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This room requires a signed-in account.",
        )

    # Check if authenticated user already has a membership record
    if user:
        existing_member = (
            db.query(RoomMember)
            .filter(RoomMember.room_id == room.id, RoomMember.user_id == user.id)
            .first()
        )
        if existing_member:
            if existing_member.revoked_at is not None:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your access to this room was revoked by the owner.",
                )
            return room, existing_member, None

    # Enforce participant limit atomically
    active_count = (
        db.query(RoomMember)
        .filter(RoomMember.room_id == room.id, RoomMember.revoked_at.is_(None))
        .count()
    )
    if active_count >= room.max_members:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Room is full (maximum {room.max_members} participants).",
        )

    if user:
        member = RoomMember(
            room_id=room.id,
            user_id=user.id,
            display_name=user.display_name,
            role="member",
        )
        guest_token = None
    else:
        guest_label = payload.guest_name or f"Guest-{active_count + 1}"
        member = RoomMember(
            room_id=room.id,
            user_id=None,
            display_name=guest_label,
            role="guest",
        )
        guest_token = None  # created after flush so we have member.id

    db.add(member)
    db.flush()

    db.add(
        Device(
            user_id=user.id if user else None,
            room_id=room.id,
            member_id=member.id,
            device_name=payload.device_name or "Web Browser",
            connection_status="online",
        )
    )

    if not user:
        guest_token = create_access_token(
            subject=member.id,
            extra_claims={
                "type": "guest",
                "room_id": room.id,
                "member_id": member.id,
            },
            expires_delta=timedelta(minutes=settings.GUEST_TOKEN_EXPIRE_MINUTES),
        )

    db.commit()
    db.refresh(member)
    return room, member, guest_token


def authorize_room_member(
    room_id: str,
    user: Optional[User],
    guest_claims: Optional[dict],
    db: Session,
) -> Tuple[Room, RoomMember]:
    """Verify the caller (authenticated user or guest token) is an active member of room_id."""
    room = db.query(Room).filter(Room.id == room_id).first()
    assert_room_active(room, db)

    member = None
    if user:
        member = (
            db.query(RoomMember)
            .filter(RoomMember.room_id == room.id, RoomMember.user_id == user.id)
            .first()
        )
    elif guest_claims and guest_claims.get("type") == "guest":
        if guest_claims.get("room_id") != room.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Guest token is not valid for this room.",
            )
        member = (
            db.query(RoomMember)
            .filter(
                RoomMember.id == guest_claims.get("member_id"),
                RoomMember.room_id == room.id,
            )
            .first()
        )

    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this room.",
        )

    if member.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your access to this room has been revoked.",
        )

    return room, member
