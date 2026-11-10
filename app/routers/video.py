from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from urllib.parse import quote

import jwt
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, Response
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.celery_app import celery_app
from app.config import setting
from app.database import get_db
from app.dependency.current_user import (
    get_current_user,
    get_current_active_user,
    get_current_user_optional_user,
    require_admin,
)
from app.media import MediaProcessingError, media_path, validate_extension
from app.models import ProcessingJob, Video, User
from app.observability.metrics import (
    ENTITLEMENT_DENIALS,
    PLAYBACK_REQUESTS,
)
from app.security import create_playback_token, decode_playback_token
from app.schemas import (
    ProcessingJobResponse,
    UploadResponse,
    VideoCreate,
    VideoResponse,
    VideoUpdate,
)
from app.tasks import process_video

router = APIRouter(prefix="/videos", tags=["videos"])

PUBLISHED_STATUSES = {"published", "ready", "PUBLISHED"}


def _ensure_upload_directory() -> Path:
    directory = Path(setting.MEDIA_ROOT).resolve() / "uploads"
    directory.mkdir(parents=True, exist_ok=True)
    return directory


@router.get("", response_model=list[VideoResponse])
def list_videos(
    status: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional_user),
):
    """
    List videos catalog.
    - Normal users & unauthenticated visitors ONLY see PUBLISHED videos.
    - Authenticated ADMINs can view any status, or all videos with ?status=all.
    """
    is_admin = current_user is not None and (current_user.role or "").upper() == "ADMIN"

    query = select(Video).order_by(Video.created_at.desc()).offset(offset).limit(limit)

    if not is_admin:
        # Non-admin users are strictly restricted to published videos only
        query = query.where(Video.status.in_(["published", "ready", "PUBLISHED"]))
    else:
        # Admin can filter by status, or view all
        if status and status.lower() != "all":
            target_status = status.lower()
            if target_status in ("published", "ready"):
                query = query.where(Video.status.in_(["published", "ready", "PUBLISHED"]))
            elif target_status in ("transcoding", "processing"):
                query = query.where(Video.status.in_(["transcoding", "processing", "TRANSCODING"]))
            elif target_status in ("transcoding_failed", "failed"):
                query = query.where(Video.status.in_(["transcoding_failed", "failed", "TRANSCODING_FAILED"]))
            elif target_status in ("pending_publish", "pending"):
                query = query.where(Video.status.in_(["pending_publish", "PENDING_PUBLISH"]))
            elif target_status in ("unpublished",):
                query = query.where(Video.status.in_(["unpublished", "UNPUBLISHED"]))
            else:
                query = query.where(Video.status == status)

    return db.scalars(query).all()


@router.get("/{video_id}", response_model=VideoResponse)
def get_video(
    video_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional_user),
):
    """
    Get single video details.
    - Published videos are public.
    - Unpublished videos are only visible to ADMIN.
    """
    video = db.get(Video, video_id)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")

    is_published = video.status in PUBLISHED_STATUSES
    if not is_published:
        is_admin = current_user is not None and (current_user.role or "").upper() == "ADMIN"
        if not is_admin:
            raise HTTPException(status_code=404, detail="video not found")

    return video


@router.post("", response_model=VideoResponse, status_code=201)
def create_video(
    data: VideoCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Existing Create Video API reused as the official Publishing API.
    - ADMIN ONLY.
    - If data.video_id is provided: validates that transcoding is completed,
      updates metadata, and activates status to 'published' with no duplicate records.
    - If data.video_id is None: creates a new video record (backward compatibility).
    """
    if data.video_id is not None:
        video = db.get(Video, data.video_id)
        if not video:
            raise HTTPException(status_code=404, detail="video not found")

        status_lower = (video.status or "").lower()

        # Reject publishing if transcoding is still in progress
        if status_lower in ("transcoding", "processing", "uploaded", "queued"):
            raise HTTPException(
                status_code=400,
                detail="Cannot publish video while transcoding is in progress",
            )

        # Reject publishing if transcoding failed
        if status_lower in ("transcoding_failed", "failed"):
            raise HTTPException(
                status_code=400,
                detail="Cannot publish video because transcoding failed",
            )

        # Validate that HLS stream exists
        if not video.hls_path:
            raise HTTPException(
                status_code=400,
                detail="Cannot publish video without transcoded HLS stream",
            )

        # Update metadata if provided
        if data.title:
            video.title = data.title
        if data.description is not None:
            video.description = data.description
        if data.thumbnail_path is not None:
            video.thumbnail_path = data.thumbnail_path
        if data.duration is not None:
            video.duration = data.duration

        # Publish the video
        video.status = "published"
        video.published_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(video)
        return video

    # Fallback / Direct creation
    video_dict = data.model_dump(exclude={"video_id"})
    video = Video(**video_dict)
    if video.status in PUBLISHED_STATUSES:
        video.published_at = datetime.now(timezone.utc)
    db.add(video)
    db.commit()
    db.refresh(video)
    return video


@router.post("/upload", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
def upload_video(
    title: str = Query(min_length=1, max_length=200),
    description: str | None = Query(default=None, max_length=5000),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Upload original video for transcoding. ADMIN ONLY.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="filename is required")
    try:
        extension = validate_extension(file.filename)
    except MediaProcessingError as error:
        raise HTTPException(status_code=415, detail=str(error)) from error

    upload_name = f"{uuid4().hex}{extension}"
    destination = _ensure_upload_directory() / upload_name
    max_bytes = setting.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    bytes_written = 0

    try:
        with destination.open("wb") as output:
            while chunk := file.file.read(1024 * 1024):
                bytes_written += len(chunk)
                if bytes_written > max_bytes:
                    raise HTTPException(status_code=413, detail="video file is too large")
                output.write(chunk)
    except HTTPException:
        destination.unlink(missing_ok=True)
        raise
    except OSError as error:
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="video upload could not be stored") from error
    finally:
        file.file.close()

    video = Video(
        title=title,
        description=description,
        source_path=str(destination.relative_to(Path(setting.MEDIA_ROOT).resolve())),
        status="transcoding",
    )
    db.add(video)
    db.flush()

    job = ProcessingJob(video_id=video.id, status="queued")
    db.add(job)
    db.commit()
    db.refresh(video)
    db.refresh(job)

    try:
        process_video.delay(job.id)
    except Exception as error:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=503, detail="processing queue is unavailable") from error

    return UploadResponse(video=video, job_id=job.id)


@router.get("/jobs/{job_id}", response_model=ProcessingJobResponse)
def get_processing_job(
    job_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    View transcoding job status and progress. ADMIN ONLY.
    """
    job = db.get(ProcessingJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="processing job not found")
    return job


@router.post("/{video_id}/retry")
def retry_transcoding(
    video_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Retry failed transcoding for a video. ADMIN ONLY.
    """
    video = db.get(Video, video_id)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")

    if not video.source_path:
        raise HTTPException(status_code=400, detail="source video file not found")

    video.status = "transcoding"
    video.processing_error = None

    job = ProcessingJob(video_id=video.id, status="queued")
    db.add(job)
    db.commit()
    db.refresh(job)

    try:
        process_video.delay(job.id)
    except Exception as error:
        raise HTTPException(status_code=503, detail="processing queue is unavailable") from error

    return {
        "message": "Transcoding job retried",
        "job_id": job.id,
        "video_id": video.id,
    }


@router.post("/{video_id}/unpublish", response_model=VideoResponse)
def unpublish_video(
    video_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Unpublish video from public streaming catalog. ADMIN ONLY.
    """
    video = db.get(Video, video_id)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")

    video.status = "unpublished"
    db.commit()
    db.refresh(video)
    return video


@router.get("/{video_id}/playback")
def playback(
    video_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Get signed HLS playback URL.
    - Published videos can be played by any authenticated user.
    - Unpublished / Pending videos can only be played by ADMIN (for preview).
    """
    PLAYBACK_REQUESTS.labels(route="playback", status="requested").inc()
    video = db.get(Video, video_id)
    if not video or not video.hls_path:
        ENTITLEMENT_DENIALS.labels(route="playback", reason="not_ready").inc()
        PLAYBACK_REQUESTS.labels(route="playback", status="denied").inc()
        raise HTTPException(status_code=404, detail="video is not ready")

    is_published = video.status in PUBLISHED_STATUSES
    if not is_published:
        is_admin = (current_user.role or "").upper() == "ADMIN"
        if not is_admin:
            ENTITLEMENT_DENIALS.labels(route="playback", reason="unpublished").inc()
            PLAYBACK_REQUESTS.labels(route="playback", status="denied").inc()
            raise HTTPException(status_code=404, detail="video is not published")

    token = create_playback_token(current_user.id, video.id)
    encoded_token = quote(token, safe="")
    return {
        "video_id": video.id,
        "expires_in": setting.PLAYBACK_TOKEN_EXPIRE_MINUTES * 60,
        "hls_url": f"/api/v1/videos/{video.id}/hls/master.m3u8?token={encoded_token}",
    }


@router.get("/{video_id}/hls/{asset_path:path}")
def hls_asset(
    video_id: int,
    asset_path: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Serve HLS media chunks and playlists with signed token.
    """
    PLAYBACK_REQUESTS.labels(route="hls", status="requested").inc()
    video = db.get(Video, video_id)
    if not video:
        ENTITLEMENT_DENIALS.labels(route="hls", reason="not_found").inc()
        PLAYBACK_REQUESTS.labels(route="hls", status="denied").inc()
        raise HTTPException(status_code=404, detail="video not found")

    token = request.query_params.get("token")
    if not token:
        ENTITLEMENT_DENIALS.labels(route="hls", reason="missing_token").inc()
        PLAYBACK_REQUESTS.labels(route="hls", status="denied").inc()
        raise HTTPException(status_code=401, detail="playback token required")

    try:
        payload = decode_playback_token(token, video_id)
        user_id = payload.get("sub")
    except jwt.PyJWTError as error:
        ENTITLEMENT_DENIALS.labels(route="hls", reason="invalid_token").inc()
        PLAYBACK_REQUESTS.labels(route="hls", status="denied").inc()
        raise HTTPException(status_code=401, detail="invalid or expired playback token") from error

    is_published = video.status in PUBLISHED_STATUSES
    if not is_published:
        user = db.get(User, int(user_id)) if user_id else None
        if not user or (user.role or "").upper() != "ADMIN":
            ENTITLEMENT_DENIALS.labels(route="hls", reason="not_published").inc()
            PLAYBACK_REQUESTS.labels(route="hls", status="denied").inc()
            raise HTTPException(status_code=404, detail="video is not published")

    try:
        requested = media_path(f"hls/{video_id}/{asset_path}")
    except MediaProcessingError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    if not requested.is_file():
        PLAYBACK_REQUESTS.labels(route="hls", status="not_found").inc()
        raise HTTPException(status_code=404, detail="media asset not found")

    if requested.suffix.lower() == ".m3u8":
        lines = requested.read_text(encoding="utf-8").splitlines()
        token_value = quote(token, safe="")
        playlist = "\n".join(
            line if not line or line.startswith("#") else f"{line}?token={token_value}"
            for line in lines
        ) + "\n"
        PLAYBACK_REQUESTS.labels(route="hls", status="served").inc()
        return Response(content=playlist, media_type="application/vnd.apple.mpegurl")

    PLAYBACK_REQUESTS.labels(route="hls", status="served").inc()
    return FileResponse(requested)


@router.patch("/{video_id}", response_model=VideoResponse)
def update_video(
    video_id: int,
    data: VideoUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Update video metadata or status. ADMIN ONLY.
    """
    video = db.get(Video, video_id)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")

    changes = data.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(video, field, value)

    if video.status in PUBLISHED_STATUSES and video.published_at is None:
        video.published_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(video)
    return video


@router.delete("/{video_id}", status_code=204)
def delete_video(
    video_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Delete video and associated jobs. ADMIN ONLY.
    """
    video = db.get(Video, video_id)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")

    # Clean up associated processing jobs
    jobs = db.scalars(select(ProcessingJob).where(ProcessingJob.video_id == video_id)).all()
    for job in jobs:
        db.delete(job)

    db.delete(video)
    db.commit()
