import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app


@pytest.fixture()
def client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Ensure WS auth uses the same in-memory test DB
    monkeypatch.setattr("app.websocket.room_ws.SessionLocal", TestingSessionLocal)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_websocket_auth_and_webrtc_signaling(client):
    reg = client.post(
        "/api/auth/register",
        json={"email": "wsowner@ghostlab.dev", "password": "Password123!", "display_name": "Owner"},
    )
    owner_token = reg.json()["access_token"]

    room_res = client.post(
        "/api/rooms",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "WS Room", "transfer_mode": "p2p", "expiry_minutes": 30},
    )
    room_id = room_res.json()["room"]["id"]
    room_code = room_res.json()["room_code"]
    owner_member_id = room_res.json()["room"]["your_member_id"]

    join = client.post("/api/rooms/join", json={"room_code": room_code, "guest_name": "Peer2"})
    guest_token = join.json()["guest_token"]
    guest_member_id = join.json()["member_id"]

    # Unauthenticated WS rejected
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/rooms/{room_id}"):
            pass

    # Authenticated owner + guest connect and exchange offer
    with client.websocket_connect(f"/ws/rooms/{room_id}?token={owner_token}") as ws_owner:
        p1 = ws_owner.receive_json()
        assert p1["type"] == "presence"
        assert p1["member_id"] == owner_member_id

        with client.websocket_connect(f"/ws/rooms/{room_id}?token={guest_token}") as ws_guest:
            p2 = ws_guest.receive_json()
            assert p2["type"] == "presence"
            p2_owner_view = ws_owner.receive_json()
            assert p2_owner_view["member_id"] == guest_member_id

            ws_owner.send_json(
                {
                    "type": "webrtc_offer",
                    "target_member_id": guest_member_id,
                    "payload": {"sdp": "fake-offer-sdp", "type": "offer"},
                }
            )
            relayed = ws_guest.receive_json()
            assert relayed["type"] == "webrtc_offer"
            assert relayed["from_member_id"] == owner_member_id
            assert relayed["payload"]["sdp"] == "fake-offer-sdp"
