import logging
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.celery_app import celery_app
from app.config import setting
from app.media import MediaProcessingError, media_path, probe_media, transcode_hls
from app.models import ProcessingJob, Video
from app.s3 import (
    S3StorageError,
    generate_presigned_url,
    is_s3_configured,
    upload_directory_to_s3,
)

logger = logging.getLogger(__name__)


@celery_app.task(name="ott.process_video")
def process_video(job_id: int) -> str:
    engine = create_engine(setting.database_url, pool_pre_ping=True)
    try:
        with Session(engine) as db:
            job = db.get(ProcessingJob, job_id)
            if not job:
                raise MediaProcessingError(
                    f"processing job {job_id} not found in database "
                    f"{setting.DB_HOST}:{setting.DB_PORT}/{setting.DB_NAME}"
                )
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
                # 1. Resolve source input: stream directly from S3 via presigned URL (no local download)
                if is_s3_configured():
                    url_ttl = max(3600, int(setting.FFMPEG_TIMEOUT_SECONDS))
                    source_input: Path | str = generate_presigned_url(
                        video.source_path, expires_in=url_ttl
                    )
                else:
                    local_source = media_path(video.source_path)
                    if not local_source.is_file():
                        raise MediaProcessingError(f"source video not found: {video.source_path}")
                    source_input = local_source

                # 2. Probe video metadata directly from S3 URL (or local file)
                metadata = probe_media(source_input)
                duration = metadata.get("format", {}).get("duration")
                if duration is not None:
                    video.duration = round(float(duration))

                # 3. Transcode to HLS and dump directly to S3 hls/ folder
                if is_s3_configured():
                    s3_hls_prefix = f"hls/{video.id}"
                    with tempfile.TemporaryDirectory(prefix=f"ott_hls_{video.id}_") as tmp_dir:
                        output_dir = Path(tmp_dir)
                        transcode_hls(source_input, output_dir)
                        logger.info(
                            f"Dumping transcoded HLS files to S3 at s3://{setting.S3_BUCKET_NAME}/{s3_hls_prefix}"
                        )
                        upload_directory_to_s3(output_dir, s3_hls_prefix)
                    video.hls_path = f"{s3_hls_prefix}/master.m3u8"
                else:
                    # Local storage fallback when S3 is not configured
                    final_output = media_path(f"hls/{video.id}")
                    if final_output.exists():
                        shutil.rmtree(final_output, ignore_errors=True)
                    playlist = transcode_hls(source_input, final_output)
                    video.hls_path = str(playlist.relative_to(Path(setting.MEDIA_ROOT).resolve()))

                # 4. Mark transcoding complete -> PENDING_PUBLISH (ready for admin approval)
                video.status = "pending_publish"
                video.processing_error = None
                job.status = "completed"
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
                return "completed"

            except (MediaProcessingError, S3StorageError, Exception) as error:
                logger.error(f"Transcoding failed for video {video.id} (job {job.id}): {error}")
                video.status = "transcoding_failed"
                video.processing_error = str(error)
                job.status = "failed"
                job.error_message = str(error)
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
                return "failed"
    finally:
        if engine.dialect.name != "sqlite":
            engine.dispose()
