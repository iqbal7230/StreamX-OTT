from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.celery_app import celery_app
from app.config import setting
from app.media import MediaProcessingError, media_path, probe_media, transcode_hls
from app.models import ProcessingJob, Video


@celery_app.task(name="ott.process_video")
def process_video(job_id: int) -> str:
    engine = create_engine(setting.database_url, pool_pre_ping=True)
    with Session(engine) as db:
        job = db.get(ProcessingJob, job_id)
        if not job:
            raise MediaProcessingError("processing job not found")
        video = db.get(Video, job.video_id)
        if not video or not video.source_path:
            job.status = "failed"
            job.error_message = "source video not found"
            db.commit()
            return "failed"
        job.status = "running"
        job.started_at = datetime.now(timezone.utc)
        video.status = "processing"
        db.commit()
        try:
            source = media_path(video.source_path)
            metadata = probe_media(source)
            duration = metadata.get("format", {}).get("duration")
            if duration is not None:
                video.duration = round(float(duration))
            output = media_path(f"hls/{video.id}")
            playlist = transcode_hls(source, output)
            video.hls_path = str(playlist.relative_to(Path(setting.MEDIA_ROOT).resolve()))
            video.status = "pending_publish"
            video.processing_error = None
            job.status = "completed"
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            return "completed"
        except MediaProcessingError as error:
            video.status = "transcoding_failed"
            video.processing_error = str(error)
            job.status = "failed"
            job.error_message = str(error)
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            return "failed"
