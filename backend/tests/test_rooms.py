from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models.room import Room


@pytest.fixture()
def db_session_factory():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    return TestingSessionLocal


@pytest.fixture()
def client(db_session_factory):
    def override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _register_user(client, email, name="User"):
    res = client.post(
        "/api/auth/register",
        json={"email": email, "password": "Password123!", "display_name": name},
    )
    assert res.status_code == 201
    return res.json()["access_token"]


def test_create_join_five_member_limit_and_revoke(client, db_session_factory):
    owner_token = _register_user(client, "owner@ghostlab.dev", "Owner")

    # Create room
    res = client.post(
        "/api/rooms",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "Alpha Drop", "transfer_mode": "auto", "expiry_minutes": 30},
    )
    assert res.status_code == 201
    data = res.json()
    room_id = data["room"]["id"]
    room_code = data["room_code"]
    assert len(room_code) == 6 and room_code.isdigit()

    # Verify plaintext code is NOT stored in DB
    db = db_session_factory()
    db_room = db.query(Room).filter(Room.id == room_id).first()
    assert db_room.room_code_hash != room_code
    db.close()

    # Invalid code fails
    bad = client.post("/api/rooms/join", json={"room_code": "000000", "guest_name": "Bad"})
    assert bad.status_code == 404

    # Add 4 more participants (total 5 including owner)
    guest_tokens = []
    for i in range(4):
        j = client.post(
            "/api/rooms/join",
            json={"room_code": room_code, "guest_name": f"Guest{i+1}"},
        )
        assert j.status_code == 200
        guest_tokens.append((j.json()["member_id"], j.json()["guest_token"]))

    # 6th participant is rejected
    sixth = client.post(
        "/api/rooms/join",
        json={"room_code": room_code, "guest_name": "Guest6"},
    )
    assert sixth.status_code == 409

    # Guest 1 can view the room
    first_member_id, first_guest_token = guest_tokens[0]
    view = client.get(
        f"/api/rooms/{room_id}",
        headers={"Authorization": f"Bearer {first_guest_token}"},
    )
    assert view.status_code == 200
    assert len(view.json()["members"]) == 5

    # Owner revokes Guest 1
    rev = client.delete(
        f"/api/rooms/{room_id}/members/{first_member_id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert rev.status_code == 200

    # Revoked guest can no longer view room
    view_after = client.get(
        f"/api/rooms/{room_id}",
        headers={"Authorization": f"Bearer {first_guest_token}"},
    )
    assert view_after.status_code == 403


def test_expired_room_rejected(client, db_session_factory):
    owner_token = _register_user(client, "exp@ghostlab.dev", "Owner")
    res = client.post(
        "/api/rooms",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "Ephemeral", "expiry_minutes": 5},
    )
    assert res.status_code == 201
    room_id = res.json()["room"]["id"]
    room_code = res.json()["room_code"]

    # Force expiry in DB
    db = db_session_factory()
    db_room = db.query(Room).filter(Room.id == room_id).first()
    db_room.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.add(db_room)
    db.commit()
    db.close()

    get_res = client.get(
        f"/api/rooms/{room_id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert get_res.status_code == 410

    join_res = client.post(
        "/api/rooms/join",
        json={"room_code": room_code, "guest_name": "LateGuest"},
    )
    assert join_res.status_code == 410
