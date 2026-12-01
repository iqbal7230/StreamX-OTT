import io
from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest

from app.config import setting
from app.s3 import (
    get_content_type,
    upload_file_to_s3,
    upload_directory_to_s3,
    get_s3_object,
    delete_s3_object,
    delete_s3_prefix,
    generate_presigned_url,
    is_s3_configured,
)


def test_mime_type_detection():
    assert get_content_type("master.m3u8") == "application/vnd.apple.mpegurl"
    assert get_content_type("segment_000.ts") == "video/MP2T"
    assert get_content_type("sample.mp4") == "video/mp4"
    assert get_content_type("poster.jpg") == "image/jpeg"
    assert get_content_type("thumb.png") == "image/png"


def test_s3_configured():
    assert is_s3_configured() is True
    assert setting.s3_region == "ap-south-1"


@patch("app.s3.get_s3_client")
def test_upload_file_to_s3(mock_get_client, tmp_path):
    mock_client = MagicMock()
    mock_get_client.return_value = mock_client

    sample_file = tmp_path / "video.mp4"
    sample_file.write_bytes(b"dummy mp4 content")

    key = upload_file_to_s3(sample_file, "upload/test_uuid.mp4")
    assert key == "upload/test_uuid.mp4"
    mock_client.upload_file.assert_called_once_with(
        Filename=str(sample_file),
        Bucket=setting.S3_BUCKET_NAME,
        Key="upload/test_uuid.mp4",
        ExtraArgs={"ContentType": "video/mp4"},
    )


@patch("app.s3.get_s3_client")
def test_upload_directory_to_s3(mock_get_client, tmp_path):
    mock_client = MagicMock()
    mock_get_client.return_value = mock_client

    # Create dummy HLS output folder
    hls_dir = tmp_path / "hls_output"
    hls_dir.mkdir()
    (hls_dir / "master.m3u8").write_text("#EXTM3U\n#EXT-X-STREAM-INF\n360p/index.m3u8")
    
    sub_dir = hls_dir / "360p"
    sub_dir.mkdir()
    (sub_dir / "index.m3u8").write_text("#EXTM3U\nsegment_000.ts")
    (sub_dir / "segment_000.ts").write_bytes(b"ts binary data")

    uploaded = upload_directory_to_s3(hls_dir, "hls/42")
    assert len(uploaded) == 3
    assert "hls/42/master.m3u8" in uploaded
    assert "hls/42/360p/index.m3u8" in uploaded
    assert "hls/42/360p/segment_000.ts" in uploaded
    assert mock_client.upload_file.call_count == 3


@patch("app.s3.get_s3_client")
def test_get_s3_object(mock_get_client):
    mock_client = MagicMock()
    mock_get_client.return_value = mock_client
    mock_client.get_object.return_value = {
        "Body": io.BytesIO(b"#EXTM3U"),
        "ContentType": "application/vnd.apple.mpegurl",
    }

    res = get_s3_object("hls/1/master.m3u8")
    assert res["ContentType"] == "application/vnd.apple.mpegurl"
    assert res["Body"].read() == b"#EXTM3U"
    mock_client.get_object.assert_called_once_with(
        Bucket=setting.S3_BUCKET_NAME,
        Key="hls/1/master.m3u8",
    )


@patch("app.s3.get_s3_client")
def test_delete_s3_prefix(mock_get_client):
    mock_client = MagicMock()
    mock_get_client.return_value = mock_client

    mock_paginator = MagicMock()
    mock_client.get_paginator.return_value = mock_paginator
    mock_paginator.paginate.return_value = [
        {"Contents": [{"Key": "hls/10/master.m3u8"}, {"Key": "hls/10/360p/index.m3u8"}]}
    ]

    deleted = delete_s3_prefix("hls/10")
    assert deleted == 2
    mock_client.delete_objects.assert_called_once()


@patch("app.s3.get_s3_client")
def test_generate_presigned_url(mock_get_client):
    mock_client = MagicMock()
    mock_get_client.return_value = mock_client
    mock_client.generate_presigned_url.return_value = "https://s3.amazonaws.com/presigned?token=123"

    url = generate_presigned_url("hls/1/master.m3u8")
    assert "https://s3.amazonaws.com" in url
    mock_client.generate_presigned_url.assert_called_once_with(
        "get_object",
        Params={"Bucket": setting.S3_BUCKET_NAME, "Key": "hls/1/master.m3u8"},
        ExpiresIn=3600,
    )
