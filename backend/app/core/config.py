import secrets
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "GHOSTLAB"
    APP_ENV: str = "development"
    SECRET_KEY: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    GUEST_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://tauri.localhost,tauri://localhost"

    DATABASE_URL: str = "sqlite:///./ghostlab.db"

    STORAGE_BACKEND: str = "local"  # local | s3 | supabase
    LOCAL_STORAGE_DIR: str = "./private_storage"
    S3_BUCKET: str = ""
    S3_ENDPOINT: str = ""
    S3_REGION: str = "us-east-1"
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "ghostlab-private"

    MAX_FILE_SIZE_MB: int = 500
    MAX_ROOM_STORAGE_MB: int = 2048
    MAX_FILES_PER_ROOM: int = 20
    MAX_ROOM_MEMBERS: int = 5
    SIGNED_URL_EXPIRE_SECONDS: int = 300
    CLEANUP_INTERVAL_SECONDS: int = 60

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def effective_secret_key(self) -> str:
        if self.SECRET_KEY and self.SECRET_KEY != "change-me-to-a-long-random-secret-key-in-production":
            return self.SECRET_KEY
        if self.APP_ENV == "production":
            raise RuntimeError("SECRET_KEY must be set to a secure value in production.")
        return _DEV_EPHEMERAL_SECRET

    @property
    def max_file_size_bytes(self) -> int:
        return self.MAX_FILE_SIZE_MB * 1024 * 1024

    @property
    def max_room_storage_bytes(self) -> int:
        return self.MAX_ROOM_STORAGE_MB * 1024 * 1024


_DEV_EPHEMERAL_SECRET = secrets.token_urlsafe(48)


@lru_cache()
def get_settings() -> Settings:
    return Settings()
