from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.api.auth import get_current_user, get_current_user_optional
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import decode_access_token
from app.models.room import Room, RoomMember
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.room import (
    CreateRoomRequest,
    CreateRoomResponse,
    JoinRoomRequest,
    JoinRoomResponse,
    RoomResponse,
)
from app.services import room_service
from app.websocket.room_ws import ws_manager

router = APIRouter(prefix="/api/rooms", tags=["Rooms"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_guest_claims_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[dict]:
    if not credentials or credentials.scheme.lower() != "bearer":
        return None
    payload = decode_access_token(credentials.credentials)
    if payload and payload.get("type") == "guest":
        return payload
    return None


@router.get("", response_model=List[RoomResponse])
def list_my_rooms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List active rooms where the authenticated user is an active member."""
    memberships = (
        db.query(RoomMember)
        .filter(RoomMember.user_id == current_user.id, RoomMember.revoked_at.is_(None))
        .all()
    )
    results: List[RoomResponse] = []
    now = datetime.now(timezone.utc)
    for m in memberships:
        room = db.query(Room).filter(Room.id == m.room_id).first()
        if not room or room.status != "active":
            continue
        if room_service.ensure_utc(room.expires_at) <= now:
            room.status = "expired"
            db.add(room)
            continue
        results.append(room_service.build_room_response(room, m, db))
    db.commit()
    results.sort(key=lambda r: r.created_at, reverse=True)
    return results


@router.post("", response_model=CreateRoomResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def create_room(
    request: Request,
    payload: CreateRoomRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a temporary transfer room and return its one-time plaintext room code."""
    room, owner_member, raw_code = room_service.create_room(payload, current_user, db)
    return CreateRoomResponse(
        room=room_service.build_room_response(room, owner_member, db),
        room_code=raw_code,
    )


@router.post("/join", response_model=JoinRoomResponse)
@limiter.limit("20/minute")
async def join_room(
    request: Request,
    payload: JoinRoomRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Join an active room using its room code (authenticated user or guest)."""
    room, member, guest_token = room_service.join_room(payload, current_user, db)
    await ws_manager.broadcast(
        room.id,
        {
            "type": "room_update",
            "event": "member_joined",
            "member_id": member.id,
            "display_name": member.display_name,
        },
    )
    return JoinRoomResponse(
        room=room_service.build_room_response(room, member, db),
        member_id=member.id,
        guest_token=guest_token,
    )


@router.get("/{room_id}", response_model=RoomResponse)
def get_room(
    room_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    guest_claims: Optional[dict] = Depends(get_guest_claims_optional),
    db: Session = Depends(get_db),
):
    """Get room details for an authorized, non-revoked participant."""
    room, member = room_service.authorize_room_member(room_id, current_user, guest_claims, db)
    return room_service.build_room_response(room, member, db)


@router.delete("/{room_id}", response_model=MessageResponse)
async def close_room(
    room_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Close a room immediately (owner only)."""
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found.")
    if room.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the room owner can close this room.")

    room.status = "closed"
    db.add(room)
    db.commit()
    await ws_manager.broadcast(room.id, {"type": "room_update", "event": "room_closed"})
    return MessageResponse(message="Room closed successfully.")


@router.delete("/{room_id}/members/{member_id}", response_model=MessageResponse)
async def revoke_member(
    room_id: str,
    member_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Revoke a participant's access to the room (owner only)."""
    room = db.query(Room).filter(Room.id == room_id).first()
    room_service.assert_room_active(room, db)
    if room.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the room owner can revoke participants.")

    member = (
        db.query(RoomMember)
        .filter(RoomMember.id == member_id, RoomMember.room_id == room.id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Participant not found.")
    if member.role == "owner":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot revoke the room owner.")

    member.revoked_at = datetime.now(timezone.utc)
    db.add(member)
    db.commit()
    await ws_manager.send_to_member(room.id, member.id, {"type": "room_update", "event": "you_were_revoked"})
    await ws_manager.broadcast(room.id, {"type": "room_update", "event": "member_revoked", "member_id": member.id})
    return MessageResponse(message="Participant access revoked.")
