import json
from typing import Dict, Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.models.user import RevokedToken, User
from app.services import room_service

router = APIRouter()


class RoomConnectionManager:
    """Tracks authenticated WebSocket connections per room and member."""

    def __init__(self):
        # room_id -> { member_id: WebSocket }
        self.rooms: Dict[str, Dict[str, WebSocket]] = {}

    async def connect(self, room_id: str, member_id: str, ws: WebSocket):
        await ws.accept()
        self.rooms.setdefault(room_id, {})[member_id] = ws

    def disconnect(self, room_id: str, member_id: str):
        room_map = self.rooms.get(room_id)
        if not room_map:
            return
        room_map.pop(member_id, None)
        if not room_map:
            self.rooms.pop(room_id, None)

    async def broadcast(self, room_id: str, payload: dict, exclude_member: Optional[str] = None):
        room_map = self.rooms.get(room_id, {})
        dead = []
        for mid, ws in list(room_map.items()):
            if exclude_member and mid == exclude_member:
                continue
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(mid)
        for mid in dead:
            self.disconnect(room_id, mid)

    async def send_to_member(self, room_id: str, target_member_id: str, payload: dict):
        ws = self.rooms.get(room_id, {}).get(target_member_id)
        if ws:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(room_id, target_member_id)


ws_manager = RoomConnectionManager()


def _authenticate_ws_token(token: Optional[str], room_id: str, db: Session):
    if not token:
        return None, None
    payload = decode_access_token(token)
    if not payload:
        return None, None

    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        return None, None

    user = None
    guest_claims = None
    if payload.get("type") == "guest":
        guest_claims = payload
    else:
        user_id = payload.get("sub")
        if user_id:
            user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()

    try:
        room, member = room_service.authorize_room_member(room_id, user, guest_claims, db)
        return room, member
    except Exception:
        return None, None


@router.websocket("/ws/rooms/{room_id}")
async def room_websocket(websocket: WebSocket, room_id: str, token: Optional[str] = None):
    db = SessionLocal()
    try:
        room, member = _authenticate_ws_token(token, room_id, db)
        if not room or not member:
            await websocket.close(code=4003, reason="Unauthorized or expired room")
            return
        member_id = member.id
        display_name = member.display_name
    finally:
        db.close()

    await ws_manager.connect(room_id, member_id, websocket)
    await ws_manager.broadcast(
        room_id,
        {
            "type": "presence",
            "event": "connected",
            "member_id": member_id,
            "display_name": display_name,
            "online_member_ids": list(ws_manager.rooms.get(room_id, {}).keys()),
        },
    )

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = msg.get("type")
            target = msg.get("target_member_id")

            # WebRTC signaling messages
            if msg_type in {"webrtc_offer", "webrtc_answer", "webrtc_ice"} and target:
                await ws_manager.send_to_member(
                    room_id,
                    target,
                    {
                        "type": msg_type,
                        "from_member_id": member_id,
                        "from_name": display_name,
                        "payload": msg.get("payload"),
                    },
                )
            elif msg_type == "p2p_file_announce":
                await ws_manager.broadcast(
                    room_id,
                    {
                        "type": "p2p_file_announce",
                        "from_member_id": member_id,
                        "from_name": display_name,
                        "file": msg.get("file"),
                    },
                    exclude_member=member_id,
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(room_id, member_id)
        await ws_manager.broadcast(
            room_id,
            {
                "type": "presence",
                "event": "disconnected",
                "member_id": member_id,
                "online_member_ids": list(ws_manager.rooms.get(room_id, {}).keys()),
            },
        )
