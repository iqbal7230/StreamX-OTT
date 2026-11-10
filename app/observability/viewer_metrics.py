
import os
import ipaddress
from pathlib import Path
from threading import Lock

import geoip2.database
from geoip2.errors import AddressNotFoundError
from fastapi import APIRouter, Request
from prometheus_client import Counter, Gauge
from app.observability.metrics import PLAYBACK_ERRORS
from user_agents import parse

router = APIRouter(prefix="/api/v1/viewer",)

# Aggregate metrics only. Never use IP addresses or session IDs as labels.
VIEWER_REQUESTS = Counter(
    "ott_viewer_requests_total",
    "Requests classified by viewer context",
    ["device_type", "browser", "os", "country"],
)

UNKNOWN_CONTEXT = Counter(
    "ott_viewer_context_unknown_total",
    "Viewer requests with incomplete context",
    ["field"],
)

# This gauge is populated only if real session lifecycle events are connected.
ACTIVE_SESSIONS = Gauge(
    "ott_viewer_active_sessions",
    "Current active playback sessions",
    ["device_type", "country"],
)

PLAYBACK_STARTS = Counter(
    "ott_playback_started_total",
    "Playback sessions started",
)
PLAYBACK_COMPLETIONS = Counter(
    "ott_playback_completed_total",
    "Playback sessions completed",
)

_geo_reader = None
_geo_lock = Lock()

geoip_path = os.getenv("GEOIP_DB_PATH", "")
if geoip_path and Path(geoip_path).is_file():
    _geo_reader = geoip2.database.Reader(geoip_path)


def get_client_ip(request: Request):
    # Uses the direct peer address. Configure trusted proxy handling
    # explicitly if your application runs behind a reverse proxy.
    if request.client is None:
        return None

    try:
        return str(ipaddress.ip_address(request.client.host))
    except ValueError:
        return None


def classify_device(user_agent: str):
    if not user_agent:
        return "unknown", "unknown", "unknown"

    ua = parse(user_agent)

    if ua.is_bot:
        device = "bot"
    elif ua.is_tablet:
        device = "tablet"
    elif ua.is_mobile:
        device = "mobile"
    elif ua.is_pc:
        device = "desktop"
    else:
        device = "other"

    # Family labels are normalized to keep cardinality manageable.
    browser = ua.browser.family if ua.browser.family else "unknown"
    os_name = ua.os.family if ua.os.family else "unknown"

    return device, browser, os_name


def get_country(ip: str | None):
    if not ip or not _geo_reader:
        return "unknown"

    address = ipaddress.ip_address(ip)
    if not address.is_global:
        return "unknown"

    try:
        with _geo_lock:
            result = _geo_reader.country(ip)
        return result.country.iso_code or "unknown"
    except (AddressNotFoundError, ValueError):
        return "unknown"


@router.get("/context")
def viewer_context(request: Request):
    """Return basic request context and update aggregate Prometheus metrics."""

    ip = get_client_ip(request)
    user_agent = request.headers.get("user-agent", "")

    device, browser, os_name = classify_device(user_agent)
    country = get_country(ip)

    VIEWER_REQUESTS.labels(
        device_type=device,
        browser=browser,
        os=os_name,
        country=country,
    ).inc()

    if device == "unknown":
        UNKNOWN_CONTEXT.labels(field="device").inc()

    if country == "unknown":
        UNKNOWN_CONTEXT.labels(field="country").inc()

    # Do not return the raw IP address to clients by default.
    return {
        "device_type": device,
        "ip": ip,
        "browser": browser,
        "operating_system": os_name,
        "country_code": country,
        "location_precision": (
            "country" if country != "unknown" else "unavailable"
        ),
    }
