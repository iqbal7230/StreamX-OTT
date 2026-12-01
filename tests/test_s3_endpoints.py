import io
from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import User, Video, ProcessingJob
from app.security import hash_password, create_access_token, create_playback_token

# Use in-memory SQLite for testing
test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
Base.metadata.create_all(bind=test_engine)


def override_get_db():
    with Session(test_engine) as session:
        yield session


app.dependency_overrides[get_db] = override_get_db

# Dummy lifespan context to prevent MySQL connection attempts during test client startup
from contextlib import asynccontextmanager
@asynccontextmanager
async def dummy_lifespan(app):
    yield

app.router.lifespan_context = dummy_lifespan
client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield


def create_test_admin():
    with Session(test_engine) as db:
        admin = User(
            username="adminuser",
            email="admin@ott.com",
            password=hash_password("AdminPass123!"),
            role="ADMIN",
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        token = create_access_token(admin.id)
        return admin, token


@patch("app.routers.video.process_video.delay")
@patch("app.routers.video.upload_fileobj_to_s3")
def test_upload_video_s3(mock_upload_s3, mock_process_delay):
    mock_upload_s3.return_value = "upload/mock_uuid.mp4"
    _, admin_token = create_test_admin()

    file_content = b"fake video bytes"
    files = {"file": ("sample.mp4", io.BytesIO(file_content), "video/mp4")}

    response = client.post(
        "/api/v1/videos/upload?title=S3+Movie",
        headers={"Authorization": f"Bearer {admin_token}"},
        files=files,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["video"]["title"] == "S3 Movie"
    assert data["video"]["source_path"].startswith("upload/")
    assert mock_upload_s3.called
    assert mock_process_delay.called


@patch("app.tasks.upload_directory_to_s3")
@patch("app.tasks.transcode_hls")
@patch("app.tasks.probe_media")
@patch("app.tasks.generate_presigned_url")
@patch("app.tasks.create_engine")
def test_process_video_direct_s3_presigned_url(
    mock_create_engine,
    mock_presign,
    mock_probe,
    mock_transcode,
    mock_upload_dir,
):
    from app.tasks import process_video

    mock_create_engine.return_value = test_engine
    mock_presign.return_value = "https://s3.ap-south-1.amazonaws.com/bucket/upload/abc.mp4?sig=1"
    mock_probe.return_value = {"format": {"duration": "123.4"}}
    mock_upload_dir.return_value = ["hls/1/master.m3u8"]

    with Session(test_engine) as db:
        video = Video(
            title="Direct S3 Transcode",
            status="transcoding",
            source_path="upload/abc.mp4",
        )
        db.add(video)
        db.flush()
        job = ProcessingJob(video_id=video.id, status="queued")
        db.add(job)
        db.commit()
        vid_id = video.id
        job_id = job.id

    result = process_video(job_id)
    assert result == "completed"
    mock_presign.assert_called_once()
    mock_probe.assert_called_once_with(mock_presign.return_value)
    assert mock_transcode.call_args[0][0] == mock_presign.return_value
    mock_upload_dir.assert_called_once()
    assert mock_upload_dir.call_args[0][1] == f"hls/{vid_id}"

    with Session(test_engine) as db:
        updated_video = db.get(Video, vid_id)
        assert updated_video.status == "pending_publish"
        assert updated_video.hls_path == f"hls/{vid_id}/master.m3u8"
        assert updated_video.duration == 123


@patch("app.routers.video.get_s3_object")
def test_hls_stream_s3_token_rewrite(mock_get_s3_obj):
    admin, admin_token = create_test_admin()
    
    with Session(test_engine) as db:
        video = Video(
            title="S3 Stream Test",
            status="published",
            source_path="upload/test.mp4",
            hls_path="hls/1/master.m3u8",
        )
        db.add(video)
        db.commit()
        db.refresh(video)
        vid_id = video.id

    token = create_playback_token(admin.id, vid_id)

    # Mock S3 master playlist content
    mock_get_s3_obj.return_value = {
        "Body": io.BytesIO(b"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\n360p/index.m3u8\n"),
        "ContentType": "application/vnd.apple.mpegurl",
    }

    response = client.get(
        f"/api/v1/videos/{vid_id}/hls/master.m3u8?token={token}"
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/vnd.apple.mpegurl"
    content = response.text
    # Verify token was injected into child playlist URL
    assert "360p/index.m3u8?token=" in content


@patch("app.routers.video.generate_presigned_url")
@patch("app.routers.video.get_s3_object")
def test_hls_rendition_serves_segments_directly_from_s3(mock_get_s3_obj, mock_presign):
    admin, _ = create_test_admin()

    with Session(test_engine) as db:
        video = Video(
            title="Direct S3 Segments",
            status="published",
            source_path="upload/test.mp4",
            hls_path="hls/1/master.m3u8",
        )
        db.add(video)
        db.commit()
        db.refresh(video)
        vid_id = video.id

    token = create_playback_token(admin.id, vid_id)
    mock_get_s3_obj.return_value = {
        "Body": io.BytesIO(b"#EXTM3U\n#EXTINF:6.0,\nsegment_000.ts\n#EXT-X-ENDLIST\n"),
        "ContentType": "application/vnd.apple.mpegurl",
    }
    mock_presign.return_value = f"https://s3.ap-south-1.amazonaws.com/bucket/hls/{vid_id}/360p/segment_000.ts?sig=abc"

    response = client.get(f"/api/v1/videos/{vid_id}/hls/360p/index.m3u8?token={token}")
    assert response.status_code == 200
    assert f"https://s3.ap-south-1.amazonaws.com/bucket/hls/{vid_id}/360p/segment_000.ts?sig=abc" in response.text
    mock_presign.assert_called_once_with(f"hls/{vid_id}/360p/segment_000.ts", expires_in=900)


@patch("app.routers.video.delete_s3_prefix")
@patch("app.routers.video.delete_s3_object")
def test_delete_video_s3(mock_del_obj, mock_del_prefix):
    admin, admin_token = create_test_admin()

    with Session(test_engine) as db:
        video = Video(
            title="To Delete",
            status="published",
            source_path="upload/delete_me.mp4",
            hls_path="hls/99/master.m3u8",
        )
        db.add(video)
        db.commit()
        db.refresh(video)
        vid_id = video.id

    response = client.delete(
        f"/api/v1/videos/{vid_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert response.status_code == 204
    mock_del_obj.assert_called_with("upload/delete_me.mp4")
    mock_del_prefix.assert_called_with(f"hls/{vid_id}")


def test_cors_headers_on_auth_error_and_video_detail():
    origin = "http://localhost:3000"

    # Unauthenticated request rejected by authenticate middleware should still have CORS header
    res_unauth = client.post(
        "/api/v1/videos/upload?title=Test",
        headers={"Origin": origin},
    )
    assert res_unauth.status_code == 401
    assert res_unauth.headers.get("access-control-allow-origin") == origin

    # Public catalog video detail 404 should also have CORS header
    res_not_found = client.get(
        "/api/v1/videos/5",
        headers={"Origin": origin},
    )
    assert res_not_found.status_code == 404
    assert res_not_found.headers.get("access-control-allow-origin") == origin
