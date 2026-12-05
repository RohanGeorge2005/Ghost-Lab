import hashlib
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import boto3
import httpx

from app.core.config import get_settings
from app.core.security import create_access_token, decode_access_token


class StorageService:
    """Abstraction over private S3, Supabase Storage, and local private storage."""

    def __init__(self):
        self.settings = get_settings()

    @property
    def backend(self) -> str:
        return self.settings.STORAGE_BACKEND.lower()

    def _local_path(self, storage_key: str) -> Path:
        base = Path(self.settings.LOCAL_STORAGE_DIR).resolve()
        base.mkdir(parents=True, exist_ok=True)
        # Prevent path traversal
        safe_rel = storage_key.lstrip("/").replace("..", "")
        target = (base / safe_rel).resolve()
        if not str(target).startswith(str(base)):
            raise ValueError("Invalid storage key path")
        target.parent.mkdir(parents=True, exist_ok=True)
        return target

    def create_signed_upload_url(self, storage_key: str, file_id: str, mime_type: str) -> str:
        ttl = self.settings.SIGNED_URL_EXPIRE_SECONDS
        if self.backend == "s3":
            s3 = boto3.client(
                "s3",
                endpoint_url=self.settings.S3_ENDPOINT or None,
                region_name=self.settings.S3_REGION,
                aws_access_key_id=self.settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=self.settings.S3_SECRET_ACCESS_KEY,
            )
            return s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": self.settings.S3_BUCKET,
                    "Key": storage_key,
                    "ContentType": mime_type,
                },
                ExpiresIn=ttl,
            )

        if self.backend == "supabase":
            url = f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/upload/sign/{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_key}"
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
            }
            resp = httpx.post(url, headers=headers, json={}, timeout=15)
            resp.raise_for_status()
            signed_path = resp.json().get("url", "")
            if signed_path.startswith("http"):
                return signed_path
            return f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1{signed_path}"

        # Local private storage signed token
        token = create_access_token(
            subject=file_id,
            extra_claims={"type": "local_upload", "storage_key": storage_key},
            expires_delta=timedelta(seconds=ttl),
        )
        return f"/api/files/local-upload/{token}"

    def create_signed_download_url(self, storage_key: str, file_id: str, filename: str) -> str:
        ttl = self.settings.SIGNED_URL_EXPIRE_SECONDS
        if self.backend == "s3":
            s3 = boto3.client(
                "s3",
                endpoint_url=self.settings.S3_ENDPOINT or None,
                region_name=self.settings.S3_REGION,
                aws_access_key_id=self.settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=self.settings.S3_SECRET_ACCESS_KEY,
            )
            return s3.generate_presigned_url(
                "get_object",
                Params={
                    "Bucket": self.settings.S3_BUCKET,
                    "Key": storage_key,
                    "ResponseContentDisposition": f'attachment; filename="{filename}"',
                },
                ExpiresIn=ttl,
            )

        if self.backend == "supabase":
            url = f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/sign/{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_key}"
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
            }
            resp = httpx.post(url, headers=headers, json={"expiresIn": ttl}, timeout=15)
            resp.raise_for_status()
            signed_path = resp.json().get("signedURL", "")
            if signed_path.startswith("http"):
                return signed_path
            return f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1{signed_path}"

        token = create_access_token(
            subject=file_id,
            extra_claims={
                "type": "local_download",
                "storage_key": storage_key,
                "filename": filename,
            },
            expires_delta=timedelta(seconds=ttl),
        )
        return f"/api/files/local-download/{token}"

    def write_local_bytes(self, storage_key: str, data: bytes, append: bool = False) -> int:
        path = self._local_path(storage_key)
        mode = "ab" if append else "wb"
        with open(path, mode) as f:
            f.write(data)
        return path.stat().st_size

    def read_local_header_and_sha256(self, storage_key: str) -> Optional[tuple[bytes, str, int]]:
        path = self._local_path(storage_key)
        if not path.exists():
            return None
        sha = hashlib.sha256()
        header = b""
        size = 0
        with open(path, "rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                if len(header) < 512:
                    header += chunk[: 512 - len(header)]
                sha.update(chunk)
                size += len(chunk)
        return header, sha.hexdigest(), size

    def get_local_file_path(self, storage_key: str) -> Optional[Path]:
        path = self._local_path(storage_key)
        return path if path.exists() else None

    def delete_object(self, storage_key: str) -> bool:
        if self.backend == "s3":
            s3 = boto3.client(
                "s3",
                endpoint_url=self.settings.S3_ENDPOINT or None,
                region_name=self.settings.S3_REGION,
                aws_access_key_id=self.settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=self.settings.S3_SECRET_ACCESS_KEY,
            )
            s3.delete_object(Bucket=self.settings.S3_BUCKET, Key=storage_key)
            return True

        if self.backend == "supabase":
            url = f"{self.settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{self.settings.SUPABASE_STORAGE_BUCKET}/{storage_key}"
            headers = {
                "Authorization": f"Bearer {self.settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": self.settings.SUPABASE_SERVICE_ROLE_KEY,
            }
            httpx.delete(url, headers=headers, timeout=15)
            return True

        path = self._local_path(storage_key)
        if path.exists():
            path.unlink()
            return True
        return False


def verify_local_token(token: str, expected_type: str) -> Optional[dict]:
    payload = decode_access_token(token)
    if not payload or payload.get("type") != expected_type:
        return None
    return payload
