import hashlib
from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.room import Room
from app.workers.cleanup import cleanup_expired_rooms


@pytest.fixture()
def db_session_factory(tmp_path, monkeypatch):
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(tmp_path / "private_storage"))
    get_settings.cache_clear()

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


def _setup_owner_and_room(client):
    reg = client.post(
        "/api/auth/register",
        json={"email": "fileowner@ghostlab.dev", "password": "Password123!"},
    )
    token = reg.json()["access_token"]
    room_res = client.post(
        "/api/rooms",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "File Drop", "expiry_minutes": 30},
    )
    return token, room_res.json()["room"]["id"], room_res.json()["room_code"]


def test_cloud_upload_download_and_validation(client):
    owner_token, room_id, room_code = _setup_owner_and_room(client)

    # Disallowed extension (.exe)
    bad_ext = client.post(
        f"/api/rooms/{room_id}/files/upload-session",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"filename": "malware.exe", "file_size": 100},
    )
    assert bad_ext.status_code == 400

    # Oversized file (> 500 MB)
    too_big = client.post(
        f"/api/rooms/{room_id}/files/upload-session",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"filename": "huge.pdf", "file_size": 501 * 1024 * 1024},
    )
    assert too_big.status_code == 413

    # Valid PDF upload with chunked append & checksum
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"
    sha = hashlib.sha256(pdf_bytes).hexdigest()

    sess = client.post(
        f"/api/rooms/{room_id}/files/upload-session",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"filename": "report.pdf", "file_size": len(pdf_bytes), "checksum": sha},
    )
    assert sess.status_code == 200
    file_id = sess.json()["file_id"]
    upload_url = sess.json()["upload_url"]

    # Chunk 1 + Chunk 2
    mid = len(pdf_bytes) // 2
    r1 = client.put(upload_url, content=pdf_bytes[:mid])
    assert r1.status_code == 200
    r2 = client.put(f"{upload_url}?append=true", content=pdf_bytes[mid:])
    assert r2.status_code == 200

    # Complete upload
    comp = client.post(
        f"/api/rooms/{room_id}/files/complete",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"file_id": file_id, "checksum": sha},
    )
    assert comp.status_code == 200
    assert comp.json()["upload_status"] == "completed"

    # Unauthorized user cannot download
    unauth = client.get(f"/api/files/{file_id}/download")
    assert unauth.status_code == 403

    # Authorized guest can download
    g = client.post("/api/rooms/join", json={"room_code": room_code, "guest_name": "Receiver"})
    guest_token = g.json()["guest_token"]
    dl = client.get(
        f"/api/files/{file_id}/download",
        headers={"Authorization": f"Bearer {guest_token}"},
    )
    assert dl.status_code == 200
    dl_url = dl.json()["download_url"]

    stream = client.get(dl_url)
    assert stream.status_code == 200
    assert stream.content == pdf_bytes


def test_spoofed_magic_bytes_rejected(client):
    owner_token, room_id, _ = _setup_owner_and_room(client)
    fake_pdf = b"MZ\x90\x00ThisIsActuallyAnExe"
    sess = client.post(
        f"/api/rooms/{room_id}/files/upload-session",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"filename": "spoofed.pdf", "file_size": len(fake_pdf)},
    )
    assert sess.status_code == 200
    file_id = sess.json()["file_id"]
    client.put(sess.json()["upload_url"], content=fake_pdf)

    comp = client.post(
        f"/api/rooms/{room_id}/files/complete",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"file_id": file_id},
    )
    assert comp.status_code == 400


def test_cleanup_worker_deletes_expired_files(client, db_session_factory):
    owner_token, room_id, _ = _setup_owner_and_room(client)
    txt = b"hello ghostlab"
    sess = client.post(
        f"/api/rooms/{room_id}/files/upload-session",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"filename": "notes.txt", "file_size": len(txt)},
    )
    file_id = sess.json()["file_id"]
    client.put(sess.json()["upload_url"], content=txt)
    client.post(
        f"/api/rooms/{room_id}/files/complete",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"file_id": file_id},
    )

    # Expire the room
    db = db_session_factory()
    room = db.query(Room).filter(Room.id == room_id).first()
    room.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
    db.add(room)
    db.commit()

    stats = cleanup_expired_rooms(db)
    assert stats["rooms_expired"] == 1
    assert stats["files_deleted"] == 1

    # Idempotent second run
    stats2 = cleanup_expired_rooms(db)
    assert stats2["files_deleted"] == 0
    db.close()
