import logging
import mimetypes
from pathlib import Path
from typing import Any, BinaryIO

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from app.config import setting

logger = logging.getLogger(__name__)

# Known MIME types for HLS and media files
MIME_TYPE_MAP = {
    ".m3u8": "application/vnd.apple.mpegurl",
    ".ts": "video/MP2T",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".m4v": "video/x-m4v",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


class S3StorageError(RuntimeError):
    pass


def get_s3_client():
    """
    Create a boto3 S3 client using credentials from configuration.
    Uses the regional endpoint with SigV4 so presigned URLs work across all regions.
    """
    if not setting.s3_enabled:
        raise S3StorageError("S3 is not configured in settings")

    region = setting.s3_region
    return boto3.client(
        "s3",
        aws_access_key_id=setting.S3_ACCESS_KEY,
        aws_secret_access_key=setting.S3_SECRET_KEY,
        region_name=region,
        endpoint_url=f"https://s3.{region}.amazonaws.com",
        config=Config(signature_version="s3v4"),
    )


def is_s3_configured() -> bool:
    """
    Check if S3 storage is enabled with valid credentials.
    """
    return setting.s3_enabled


def get_content_type(file_path: Path | str) -> str:
    path = Path(file_path)
    ext = path.suffix.lower()
    if ext in MIME_TYPE_MAP:
        return MIME_TYPE_MAP[ext]
    mime, _ = mimetypes.guess_type(str(path))
    return mime or "application/octet-stream"


def upload_file_to_s3(
    local_path: Path | str,
    s3_key: str,
    content_type: str | None = None,
) -> str:
    """
    Upload a local file to S3 bucket.
    """
    local = Path(local_path)
    if not local.is_file():
        raise S3StorageError(f"Local file not found: {local}")

    client = get_s3_client()
    ct = content_type or get_content_type(local)
    s3_key_clean = s3_key.lstrip("/")

    try:
        client.upload_file(
            Filename=str(local),
            Bucket=setting.S3_BUCKET_NAME,
            Key=s3_key_clean,
            ExtraArgs={"ContentType": ct},
        )
        logger.info(f"Uploaded {local} to s3://{setting.S3_BUCKET_NAME}/{s3_key_clean} ({ct})")
        return s3_key_clean
    except ClientError as e:
        logger.error(f"Failed to upload {local} to S3: {e}")
        raise S3StorageError(f"S3 upload failed: {e}") from e


def upload_fileobj_to_s3(
    fileobj: BinaryIO,
    s3_key: str,
    content_type: str | None = None,
) -> str:
    """
    Upload a binary file-like object directly to S3.
    """
    client = get_s3_client()
    s3_key_clean = s3_key.lstrip("/")
    ct = content_type or get_content_type(s3_key_clean)
    try:
        client.upload_fileobj(
            Fileobj=fileobj,
            Bucket=setting.S3_BUCKET_NAME,
            Key=s3_key_clean,
            ExtraArgs={"ContentType": ct},
        )
        logger.info(f"Uploaded stream to s3://{setting.S3_BUCKET_NAME}/{s3_key_clean} ({ct})")
        return s3_key_clean
    except ClientError as e:
        logger.error(f"Failed to upload stream to S3: {e}")
        raise S3StorageError(f"S3 upload failed: {e}") from e


def download_file_from_s3(s3_key: str, local_destination: Path | str) -> Path:
    """
    Download an S3 object to a local file.
    """
    dest = Path(local_destination)
    dest.parent.mkdir(parents=True, exist_ok=True)
    client = get_s3_client()
    s3_key_clean = s3_key.lstrip("/")

    try:
        client.download_file(
            Bucket=setting.S3_BUCKET_NAME,
            Key=s3_key_clean,
            Filename=str(dest),
        )
        logger.info(f"Downloaded s3://{setting.S3_BUCKET_NAME}/{s3_key_clean} to {dest}")
        return dest
    except ClientError as e:
        logger.error(f"Failed to download {s3_key_clean} from S3: {e}")
        raise S3StorageError(f"S3 download failed: {e}") from e


def upload_directory_to_s3(local_dir: Path | str, s3_prefix: str) -> list[str]:
    """
    Recursively upload all files in local_dir to S3 under s3_prefix.
    Example: local_dir has master.m3u8 and 360p/index.m3u8, s3_prefix="hls/1"
    Uploaded keys: "hls/1/master.m3u8", "hls/1/360p/index.m3u8", etc.
    """
    root = Path(local_dir)
    if not root.is_dir():
        raise S3StorageError(f"Local directory not found: {root}")

    client = get_s3_client()
    prefix_clean = s3_prefix.strip("/")
    uploaded_keys: list[str] = []

    for file_path in root.rglob("*"):
        if file_path.is_file():
            rel_path = file_path.relative_to(root).as_posix()
            s3_key = f"{prefix_clean}/{rel_path}"
            ct = get_content_type(file_path)
            try:
                client.upload_file(
                    Filename=str(file_path),
                    Bucket=setting.S3_BUCKET_NAME,
                    Key=s3_key,
                    ExtraArgs={"ContentType": ct},
                )
                uploaded_keys.append(s3_key)
            except ClientError as e:
                logger.error(f"Failed to upload {file_path} to S3 ({s3_key}): {e}")
                raise S3StorageError(f"Failed to upload directory to S3: {e}") from e

    logger.info(f"Uploaded {len(uploaded_keys)} files from {root} to s3://{setting.S3_BUCKET_NAME}/{prefix_clean}")
    return uploaded_keys


def get_s3_object(s3_key: str) -> dict[str, Any]:
    """
    Fetch an S3 object (dict containing 'Body', 'ContentType', etc.).
    """
    client = get_s3_client()
    s3_key_clean = s3_key.lstrip("/")
    try:
        return client.get_object(Bucket=setting.S3_BUCKET_NAME, Key=s3_key_clean)
    except ClientError as e:
        error_code = e.response.get("Error", {}).get("Code")
        if error_code in ("NoSuchKey", "404"):
            raise FileNotFoundError(f"S3 object not found: {s3_key_clean}") from e
        logger.error(f"Error getting S3 object {s3_key_clean}: {e}")
        raise S3StorageError(f"Failed to get S3 object: {e}") from e


def delete_s3_object(s3_key: str) -> bool:
    """
    Delete a single object from S3.
    """
    client = get_s3_client()
    s3_key_clean = s3_key.lstrip("/")
    try:
        client.delete_object(Bucket=setting.S3_BUCKET_NAME, Key=s3_key_clean)
        logger.info(f"Deleted s3://{setting.S3_BUCKET_NAME}/{s3_key_clean}")
        return True
    except ClientError as e:
        logger.error(f"Failed to delete S3 object {s3_key_clean}: {e}")
        return False


def delete_s3_prefix(s3_prefix: str) -> int:
    """
    Delete all objects matching prefix in S3 (e.g. 'hls/1/').
    """
    client = get_s3_client()
    prefix_clean = s3_prefix.strip("/") + "/"
    deleted_count = 0

    try:
        paginator = client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=setting.S3_BUCKET_NAME, Prefix=prefix_clean):
            contents = page.get("Contents", [])
            if not contents:
                continue
            delete_entries = [{"Key": obj["Key"]} for obj in contents]
            client.delete_objects(
                Bucket=setting.S3_BUCKET_NAME,
                Delete={"Objects": delete_entries},
            )
            deleted_count += len(delete_entries)

        logger.info(f"Deleted {deleted_count} objects under prefix '{prefix_clean}' in S3")
        return deleted_count
    except ClientError as e:
        logger.error(f"Failed to delete prefix {prefix_clean} from S3: {e}")
        return deleted_count


def generate_presigned_url(s3_key: str, expires_in: int = 3600) -> str:
    """
    Generate a presigned GET URL for an S3 object.
    """
    client = get_s3_client()
    s3_key_clean = s3_key.lstrip("/")
    try:
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": setting.S3_BUCKET_NAME, "Key": s3_key_clean},
            ExpiresIn=expires_in,
        )
    except ClientError as e:
        raise S3StorageError(f"Failed to generate presigned URL: {e}") from e
