import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from app.config import setting

ALLOWED_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}

# Target HLS renditions ordered from lowest to highest resolution
HLS_RENDITIONS = [
    {
        "name": "360p",
        "height": 360,
        "video_bitrate": "800k",
        "maxrate": "856k",
        "bufsize": "1200k",
        "audio_bitrate": "96k",
    },
    {
        "name": "720p",
        "height": 720,
        "video_bitrate": "2800k",
        "maxrate": "2996k",
        "bufsize": "4200k",
        "audio_bitrate": "128k",
    },
    {
        "name": "1080p",
        "height": 1080,
        "video_bitrate": "5000k",
        "maxrate": "5350k",
        "bufsize": "7500k",
        "audio_bitrate": "192k",
    },
]


class MediaProcessingError(RuntimeError):
    pass


def validate_extension(filename: str) -> str:
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise MediaProcessingError("unsupported video file extension")
    return extension


def _resolve_tool(configured_path: str, fallback_name: str) -> str:
    """Resolve configured ffmpeg/ffprobe path, falling back to PATH if needed."""
    if shutil.which(configured_path):
        return configured_path
    found = shutil.which(fallback_name)
    if found:
        return found
    return configured_path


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
        raise MediaProcessingError(f"media processing tool is not installed: {command[0]}") from error
    except subprocess.CalledProcessError as error:
        detail = error.stderr.strip()[-1000:] if error.stderr else "unknown media processing error"
        raise MediaProcessingError(detail) from error


def probe_media(source_path: Path | str) -> dict[str, Any]:
    ffprobe_bin = _resolve_tool(setting.FFPROBE_PATH, "ffprobe")
    result = _run([
        ffprobe_bin,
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


def _get_source_video_info(metadata: dict[str, Any]) -> tuple[int, bool]:
    video_stream = next(
        (s for s in metadata.get("streams", []) if s.get("codec_type") == "video"),
        None,
    )
    if not video_stream:
        raise MediaProcessingError("media file contains no video stream")

    height = int(video_stream.get("height") or 0)
    if height <= 0:
        raise MediaProcessingError("unable to determine source video height")

    has_audio = any(s.get("codec_type") == "audio" for s in metadata.get("streams", []))
    return height, has_audio


def _select_renditions(source_height: int) -> list[dict[str, Any]]:
    # Include renditions up to the source height, always keeping at least the lowest tier
    eligible = [r for r in HLS_RENDITIONS if r["height"] <= source_height]
    return eligible if eligible else [HLS_RENDITIONS[0]]


def transcode_hls(source_path: Path | str, output_dir: Path) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    metadata = probe_media(source_path)
    source_height, has_audio = _get_source_video_info(metadata)
    renditions = _select_renditions(source_height)

    ffmpeg_bin = _resolve_tool(setting.FFMPEG_PATH, "ffmpeg")
    master_playlist = output_dir / "master.m3u8"
    cmd: list[str] = [
        ffmpeg_bin,
        "-y",
    ]

    # When reading directly from S3 over HTTP/HTTPS, enable reconnects so transient
    # socket/keepalive resets during multi-bitrate encoding do not truncate the video.
    if str(source_path).startswith(("http://", "https://")):
        cmd.extend([
            "-reconnect", "1",
            "-reconnect_on_network_error", "1",
            "-reconnect_delay_max", "5",
            "-rw_timeout", "30000000",
        ])

    cmd.extend([
        "-i", str(source_path),
        "-c:v", "libx264",
        "-preset", "medium",
        "-sc_threshold", "0",
        "-g", "60",
        "-keyint_min", "60",
    ])

    if has_audio:
        cmd.extend(["-c:a", "aac", "-ar", "48000", "-ac", "2"])

    var_stream_entries: list[str] = []

    for idx, r in enumerate(renditions):
        rendition_dir = output_dir / r["name"]
        rendition_dir.mkdir(parents=True, exist_ok=True)

        # Map video (and audio if present) for each rendition
        cmd.extend(["-map", "0:v:0"])
        if has_audio:
            cmd.extend(["-map", "0:a:0"])

        # Even width divisible by 2 via scale=-2:<height>
        cmd.extend([
            f"-filter:v:{idx}", f"scale=-2:{r['height']}",
            f"-b:v:{idx}", r["video_bitrate"],
            f"-maxrate:v:{idx}", r["maxrate"],
            f"-bufsize:v:{idx}", r["bufsize"],
        ])

        if has_audio:
            cmd.extend([f"-b:a:{idx}", r["audio_bitrate"]])
            var_stream_entries.append(f"v:{idx},a:{idx},name:{r['name']}")
        else:
            var_stream_entries.append(f"v:{idx},name:{r['name']}")

    cmd.extend([
        "-f", "hls",
        "-hls_time", "6",
        "-hls_playlist_type", "vod",
        "-hls_flags", "independent_segments",
        "-master_pl_name", "master.m3u8",
        "-var_stream_map", " ".join(var_stream_entries),
        "-hls_segment_filename", f"{output_dir.as_posix()}/%v/segment_%03d.ts",
        f"{output_dir.as_posix()}/%v/index.m3u8",
    ])

    _run(cmd)

    if not master_playlist.is_file():
        raise MediaProcessingError("FFmpeg did not create an HLS master playlist")

    source_duration = float(metadata.get("format", {}).get("duration") or 0)
    for r in renditions:
        rendition_playlist = output_dir / r["name"] / "index.m3u8"
        if not rendition_playlist.is_file():
            raise MediaProcessingError(f"FFmpeg did not create {r['name']} playlist")

        # Guard against truncated transcodes (e.g. dropped HTTP stream)
        if source_duration > 10:
            hls_duration = sum(
                float(line.split(":")[1].rstrip(","))
                for line in rendition_playlist.read_text(encoding="utf-8").splitlines()
                if line.startswith("#EXTINF:")
            )
            if hls_duration < source_duration - 5.0:
                raise MediaProcessingError(
                    f"HLS transcoding truncated for {r['name']}: got {hls_duration:.1f}s of {source_duration:.1f}s"
                )

    return master_playlist


def media_path(relative_path: str) -> Path:
    root = Path(setting.MEDIA_ROOT).resolve()
    target = (root / relative_path).resolve()
    if os.path.commonpath((root, target)) != str(root):
        raise MediaProcessingError("invalid media path")
    return target