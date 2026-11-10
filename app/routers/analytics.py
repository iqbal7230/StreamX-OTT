from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import PlaybackEvent, Video
from app.observability.viewer_metrics import (
    PLAYBACK_COMPLETIONS,
    PLAYBACK_STARTS,
)
from app.observability.metrics import (
    ACTIVE_PLAYBACK_SESSIONS,
    ACTIVE_USERS,
    ACTIVE_ANONYMOUS_USERS,
    ACTIVE_VOD_USERS,
    AVERAGE_WATCH_DURATION,
    PLAYBACK_SESSIONS_BY_DEVICE,
    UNIQUE_PLAYBACK_SESSIONS,
    PLAYBACK_ERRORS,
    REBUFFER_SECONDS,
    VIDEO_STARTS,
    VIDEO_STARTUP,
    WATCH_SECONDS,
)
from app.observability.viewer_metrics import classify_device
from app.schemas import (
    PlaybackEventCreate,
    PlaybackEventResponse,
    PlaybackSummaryResponse,
)

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])


@router.post("/events", response_model=PlaybackEventResponse, status_code=202)
def record_playback_event(
    data: PlaybackEventCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    occurred_at = data.occurred_at
    if occurred_at.tzinfo is None:
        occurred_at = occurred_at.replace(tzinfo=timezone.utc)
    if occurred_at < now - timedelta(days=1) or occurred_at > now + timedelta(minutes=5):
        raise HTTPException(status_code=422, detail="event timestamp is outside the accepted window")

    video = db.get(Video, data.video_id)
    if not video or video.status != "ready":
        raise HTTPException(status_code=404, detail="video not found")
    if data.event_type == "playback_error" and not data.error_code:
        raise HTTPException(status_code=422, detail="error_code is required for playback errors")
    if data.event_type != "playback_error" and data.error_code:
        raise HTTPException(status_code=422, detail="error_code is only valid for playback errors")
    if data.event_type == "playback_rebuffer" and data.rebuffer_seconds is None:
        raise HTTPException(status_code=422, detail="rebuffer_seconds is required for rebuffer events")

    user_id = getattr(request.state, "user_id", None)
    device_type, _, _ = classify_device(request.headers.get("user-agent", ""))
    event = PlaybackEvent(
        video_id=data.video_id,
        user_id=int(user_id) if user_id is not None else None,
        session_id=data.session_id,
        device_type=device_type,
        client_event_id=data.client_event_id,
        event_type=data.event_type,
        position_seconds=data.position_seconds,
        watch_duration_seconds=data.watch_duration_seconds,
        startup_seconds=data.startup_seconds,
        rebuffer_seconds=data.rebuffer_seconds,
        error_code=data.error_code,
        occurred_at=occurred_at,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if data.client_event_id:
            return PlaybackEventResponse(accepted=True, duplicate=True)
        raise

    if data.event_type == "playback_started":
        PLAYBACK_STARTS.inc()
        VIDEO_STARTS.inc()
        if data.startup_seconds is not None:
            VIDEO_STARTUP.observe(data.startup_seconds)
    if data.event_type in {"playback_progress", "playback_completed"} and data.watch_duration_seconds:
        WATCH_SECONDS.inc(data.watch_duration_seconds)
    if data.event_type == "playback_rebuffer":
        REBUFFER_SECONDS.inc(data.rebuffer_seconds or 0)
    if data.event_type == "playback_completed":
        PLAYBACK_COMPLETIONS.inc()
    if data.event_type == "playback_error":
        PLAYBACK_ERRORS.inc()
    _refresh_activity_metrics(db)
    return PlaybackEventResponse(accepted=True)


def _refresh_activity_metrics(db: Session) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=5)
    active = select(PlaybackEvent).where(PlaybackEvent.occurred_at >= cutoff)
    events = db.scalars(active).all()
    sessions = {event.session_id for event in events}
    users = {event.user_id for event in events if event.user_id is not None}
    anonymous = {event.session_id for event in events if event.user_id is None}
    durations = [
        event.watch_duration_seconds
        for event in events
        if event.watch_duration_seconds is not None
    ]
    UNIQUE_PLAYBACK_SESSIONS.set(len(sessions))
    ACTIVE_PLAYBACK_SESSIONS.set(len(sessions))
    ACTIVE_VOD_USERS.set(len(users))
    ACTIVE_USERS.set(len(users | anonymous))
    ACTIVE_ANONYMOUS_USERS.set(len(anonymous))
    AVERAGE_WATCH_DURATION.set(sum(durations) / len(durations) if durations else 0)
    for device_type in ("desktop", "mobile", "tablet", "other", "bot", "unknown"):
        PLAYBACK_SESSIONS_BY_DEVICE.labels(device_type=device_type).set(
            len({event.session_id for event in events if event.device_type == device_type})
        )


@router.get("/videos/{video_id}/summary", response_model=PlaybackSummaryResponse)
def playback_summary(video_id: int, db: Session = Depends(get_db)):
    if not db.get(Video, video_id):
        raise HTTPException(status_code=404, detail="video not found")
    row = db.execute(
        select(
            func.count(PlaybackEvent.id),
            func.sum(case((PlaybackEvent.event_type == "playback_started", 1), else_=0)),
            func.sum(case((PlaybackEvent.event_type == "playback_completed", 1), else_=0)),
            func.sum(case((PlaybackEvent.event_type == "playback_error", 1), else_=0)),
            func.count(func.distinct(PlaybackEvent.session_id)),
            func.coalesce(func.sum(PlaybackEvent.watch_duration_seconds), 0),
            func.coalesce(func.avg(PlaybackEvent.watch_duration_seconds), 0),
        ).where(PlaybackEvent.video_id == video_id)
    ).one()
    return PlaybackSummaryResponse(
        video_id=video_id,
        total_events=int(row[0] or 0),
        starts=int(row[1] or 0),
        completions=int(row[2] or 0),
        errors=int(row[3] or 0),
        unique_sessions=int(row[4] or 0),
        total_watch_duration_seconds=float(row[5] or 0),
        average_watch_duration_seconds=float(row[6] or 0),
    )
