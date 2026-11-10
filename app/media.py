import json
import os
import subprocess
from pathlib import Path
from typing import Any

from app.config import setting

ALLOWED_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}


class MediaProcessingError(RuntimeError):
    pass


def validate_extension(filename: str) -> str:
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise MediaProcessingError("unsupported video file extension")
    return extension


def _run(command: list[str]) -> subprocess.CompletedProcess[str]:
    try:
        return subprocess.run(
            command,
            check=True,
            capture_output=True,
            text=True,
            timeout=setting.FFMPEG_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired as error:
        raise MediaProcessingError("media processing timed out") from error
    except FileNotFoundError as error:
        raise MediaProcessingError("media processing tool is not installed") from error
    except subprocess.CalledProcessError as error:
        detail = error.stderr.strip()[-1000:] if error.stderr else "unknown media processing error"
        raise MediaProcessingError(detail) from error


def probe_media(source_path: Path) -> dict[str, Any]:
    result = _run([
        setting.FFPROBE_PATH,
        "-v", "error",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        str(source_path),
    ])
    try:
        data = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise MediaProcessingError("ffprobe returned invalid metadata") from error
    if not data.get("streams"):
        raise MediaProcessingError("media file contains no streams")
    return data


def transcode_hls(source_path: Path, output_dir: Path) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    playlist = output_dir / "master.m3u8"
    _run([
        setting.FFMPEG_PATH,
        "-y",
        "-i", str(source_path),
        "-map", "0:v:0",
        "-map", "0:a:0?",
        "-c:v", "libx264",
        "-c:a", "aac",
        "-preset", "medium",
        "-f", "hls",
        "-hls_time", "6",
        "-hls_playlist_type", "vod",
        "-hls_segment_filename", str(output_dir / "segment_%03d.ts"),
        str(output_dir / "index.m3u8"),
    ])
    if not (output_dir / "index.m3u8").is_file():
        raise MediaProcessingError("FFmpeg did not create an HLS playlist")
    playlist.write_text(
        '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nindex.m3u8\n',
        encoding="utf-8",
    )
    return playlist


def media_path(relative_path: str) -> Path:
    root = Path(setting.MEDIA_ROOT).resolve()
    target = (root / relative_path).resolve()
    if os.path.commonpath((root, target)) != str(root):
        raise MediaProcessingError("invalid media path")
    return target
