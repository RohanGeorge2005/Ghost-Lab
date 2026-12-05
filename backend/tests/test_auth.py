import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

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


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["app"] == "GHOSTLAB"


def test_register_login_me_logout(client):
    # Register
    res = client.post(
        "/api/auth/register",
        json={"email": "ghost@example.com", "password": "StrongPassword123!", "display_name": "Casper"},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    assert res.json()["user"]["display_name"] == "Casper"

    # Duplicate register fails
    dup = client.post(
        "/api/auth/register",
        json={"email": "ghost@example.com", "password": "StrongPassword123!"},
    )
    assert dup.status_code == 409

    # Get me
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "ghost@example.com"

    # Update profile
    patch = client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"display_name": "Phantom", "avatar_color": "#38BDF8"},
    )
    assert patch.status_code == 200
    assert patch.json()["display_name"] == "Phantom"
    assert patch.json()["avatar_color"] == "#38BDF8"

    # Logout revokes token
    out = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert out.status_code == 200

    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401

    # Login works
    login = client.post(
        "/api/auth/login",
        json={"email": "ghost@example.com", "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]
