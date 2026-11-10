from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    role: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=1)


class VideoCreate(BaseModel):
    video_id: int | None = Field(default=None, description="ID of existing uploaded video to publish")
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    duration: int | None = Field(default=None, ge=0)
    thumbnail_path: str | None = Field(default=None, max_length=500)
    status: str = Field(
        default="published",
        pattern="^(draft|processing|ready|failed|archived|uploaded|transcoding|transcoding_failed|pending_publish|published|unpublished|UPLOADED|TRANSCODING|TRANSCODING_FAILED|PENDING_PUBLISH|PUBLISHED|UNPUBLISHED)$",
    )


class VideoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    duration: int | None = Field(default=None, ge=0)
    thumbnail_path: str | None = Field(default=None, max_length=500)
    status: str | None = Field(
        default=None,
        pattern="^(draft|processing|ready|failed|archived|uploaded|transcoding|transcoding_failed|pending_publish|published|unpublished|UPLOADED|TRANSCODING|TRANSCODING_FAILED|PENDING_PUBLISH|PUBLISHED|UNPUBLISHED)$",
    )


class RoleUpdateRequest(BaseModel):
    role: Literal["ADMIN", "USER", "admin", "user"]


class VideoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    duration: int | None
    status: str
    thumbnail_path: str | None
    source_path: str | None
    hls_path: str | None
    processing_error: str | None
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


class UploadResponse(BaseModel):
    video: VideoResponse
    job_id: int


class ProcessingJobResponse(BaseModel):
    id: int
    video_id: int
    status: str
    error_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime


PlaybackEventType = Literal[
    "playback_started",
    "playback_progress",
    "playback_completed",
    "playback_error",
    "playback_rebuffer",
]


class PlaybackEventCreate(BaseModel):
    video_id: int = Field(gt=0)
    session_id: str = Field(min_length=8, max_length=128)
    client_event_id: str | None = Field(default=None, min_length=8, max_length=128)
    event_type: PlaybackEventType
    position_seconds: float | None = Field(default=None, ge=0, le=31_536_000)
    watch_duration_seconds: float | None = Field(default=None, ge=0, le=31_536_000)
    startup_seconds: float | None = Field(default=None, ge=0, le=3600)
    rebuffer_seconds: float | None = Field(default=None, ge=0, le=31_536_000)
    error_code: str | None = Field(default=None, min_length=1, max_length=100)
    occurred_at: datetime


class PlaybackEventResponse(BaseModel):
    accepted: bool
    duplicate: bool = False


class PlaybackSummaryResponse(BaseModel):
    video_id: int
    total_events: int
    starts: int
    completions: int
    errors: int
    unique_sessions: int
    total_watch_duration_seconds: float
    average_watch_duration_seconds: float
