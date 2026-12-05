from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

ALLOWED_EXPIRY_MINUTES = {5, 15, 30, 60, 360, 720, 1440}


class CreateRoomRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    transfer_mode: Literal["cloud", "p2p", "auto"] = "auto"
    expiry_minutes: int = 30
    allow_guests: bool = True
    allow_member_uploads: bool = True

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return v.strip()

    @field_validator("expiry_minutes")
    @classmethod
    def validate_expiry(cls, v: int) -> int:
        if v not in ALLOWED_EXPIRY_MINUTES:
            raise ValueError(f"expiry_minutes must be one of {sorted(ALLOWED_EXPIRY_MINUTES)}")
        return v


class JoinRoomRequest(BaseModel):
    room_code: str = Field(min_length=6, max_length=12)
    guest_name: Optional[str] = Field(default=None, min_length=2, max_length=60)
    device_name: Optional[str] = Field(default="Web Browser", max_length=120)

    @field_validator("guest_name")
    @classmethod
    def clean_guest(cls, v: Optional[str]) -> Optional[str]:
        return v.strip() if v else None


class RoomMemberResponse(BaseModel):
    id: str
    room_id: str
    user_id: Optional[str]
    display_name: str
    role: str
    joined_at: datetime
    revoked_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class RoomResponse(BaseModel):
    id: str
    name: str
    owner_id: str
    transfer_mode: str
    status: str
    max_members: int
    allow_guests: bool
    allow_member_uploads: bool
    expires_at: datetime
    created_at: datetime
    members: List[RoomMemberResponse] = []
    your_member_id: Optional[str] = None
    your_role: Optional[str] = None

    model_config = {"from_attributes": True}


class CreateRoomResponse(BaseModel):
    room: RoomResponse
    room_code: str


class JoinRoomResponse(BaseModel):
    room: RoomResponse
    member_id: str
    guest_token: Optional[str] = None
