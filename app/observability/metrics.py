from prometheus_client import Counter, Gauge, Histogram

AUTH_ATTEMPTS = Counter(
    "ott_auth_attempts_total",
    "Authentication attempts by outcome",
    ("outcome",),
)
VIDEO_STARTS = Counter(
    "ott_video_starts_total",
    "Video playback starts",
)
VIDEO_STARTUP = Histogram(
    "ott_video_startup_seconds",
    "Time from playback request to playback start",
)
WATCH_SECONDS = Counter(
    "ott_watch_seconds_total",
    "Reported playback watch duration",
)
REBUFFER_SECONDS = Counter(
    "ott_rebuffer_seconds_total",
    "Reported playback rebuffer duration",
)
PLAYBACK_ERRORS = Counter(
    "ott_playback_errors_total",
    "Playback errors reported by clients",
)

REQUESTS = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ("method", "route", "status_code", "service", "environment"),
)
REQUEST_DURATION = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    ("method", "route", "service", "environment"),
)
IN_FLIGHT = Gauge(
    "http_requests_in_flight",
    "HTTP requests currently being processed",
    ("service", "environment"),
)
UNHANDLED_EXCEPTIONS = Counter(
    "http_unhandled_exceptions_total",
    "Unhandled HTTP exceptions",
    ("route", "service", "environment"),
)
RATE_LIMITED = Counter(
    "http_rate_limited_total",
    "HTTP requests rejected by rate limiting",
    ("route", "service", "environment"),
)
PLAYBACK_REQUESTS = Counter(
    "ott_playback_requests_total",
    "Playback metadata and HLS requests",
    ("route", "status"),
)
ENTITLEMENT_DENIALS = Counter(
    "ott_entitlement_denials_total",
    "Playback requests denied by entitlement or token checks",
    ("route", "reason"),
)
UNIQUE_PLAYBACK_SESSIONS = Gauge(
    "ott_playback_unique_sessions",
    "Unique playback sessions observed in the configured activity window",
)
AVERAGE_WATCH_DURATION = Gauge(
    "ott_playback_average_watch_duration_seconds",
    "Average reported watch duration in the configured activity window",
)
ACTIVE_VOD_USERS = Gauge(
    "ott_active_vod_users",
    "Distinct authenticated users active in the configured activity window",
)
ACTIVE_USERS = Gauge(
    "ott_active_users",
    "Distinct active playback users and anonymous sessions in the configured activity window",
)
ACTIVE_ANONYMOUS_USERS = Gauge(
    "ott_active_anonymous_users",
    "Distinct anonymous playback sessions in the configured activity window",
)
ACTIVE_PLAYBACK_SESSIONS = Gauge(
    "ott_active_playback_sessions",
    "Distinct active playback sessions in the configured activity window",
)
PLAYBACK_SESSIONS_BY_DEVICE = Gauge(
    "ott_active_playback_sessions_by_device",
    "Active playback sessions by normalized device type",
    ("device_type",),
)
for _device_type in ("desktop", "mobile", "tablet", "other", "bot", "unknown"):
    PLAYBACK_SESSIONS_BY_DEVICE.labels(device_type=_device_type).set(0)
UNIQUE_PLAYBACK_SESSIONS.set(0)
AVERAGE_WATCH_DURATION.set(0)
ACTIVE_VOD_USERS.set(0)
ACTIVE_USERS.set(0)
ACTIVE_ANONYMOUS_USERS.set(0)
ACTIVE_PLAYBACK_SESSIONS.set(0)

COLLECTOR_SUCCESS = Gauge("collector_last_success_timestamp_seconds", "Last successful collection time")
COLLECTOR_HEALTH = Gauge("collector_health", "Collector health (1 healthy, 0 unhealthy)")
COLLECTOR_FAILURES = Counter("collector_failures_total", "Infrastructure collector failures")

CPU_USAGE = Gauge("system_cpu_usage_percent", "Host CPU utilization percentage")
CPU_CORE_USAGE = Gauge("system_cpu_core_usage_percent", "Host CPU utilization by core", ("core",))
LOAD_AVERAGE = Gauge("system_load_average", "Host load average", ("period",))
MEMORY_TOTAL = Gauge("system_memory_total_bytes", "Total host physical memory")
MEMORY_USED = Gauge("system_memory_used_bytes", "Used host physical memory")
MEMORY_AVAILABLE = Gauge("system_memory_available_bytes", "Available host physical memory")
MEMORY_USAGE = Gauge("system_memory_usage_percent", "Host memory utilization percentage")
SWAP_USAGE = Gauge("system_swap_usage_percent", "Host swap utilization percentage")
DISK_TOTAL = Gauge("system_disk_total_bytes", "Host disk capacity", ("mountpoint",))
DISK_USED = Gauge("system_disk_used_bytes", "Host disk used space", ("mountpoint",))
DISK_FREE = Gauge("system_disk_free_bytes", "Host disk free space", ("mountpoint",))
DISK_USAGE = Gauge("system_disk_usage_percent", "Host disk utilization percentage", ("mountpoint",))
NETWORK_BYTES = Gauge("system_network_bytes_total", "Network bytes by interface", ("interface", "direction"))
NETWORK_PACKETS = Gauge("system_network_packets_total", "Network packets by interface", ("interface", "direction"))
NETWORK_ERRORS = Gauge("system_network_errors_total", "Network errors by interface", ("interface", "direction"))
NETWORK_DROPS = Gauge("system_network_drops_total", "Network drops by interface", ("interface", "direction"))
PROCESS_CPU = Gauge("process_cpu_usage_percent", "FastAPI process CPU utilization percentage")
PROCESS_MEMORY = Gauge("process_memory_bytes", "FastAPI process resident memory")
PROCESS_THREADS = Gauge("process_threads", "FastAPI process thread count")
PROCESS_OPEN_FILES = Gauge("process_open_files", "FastAPI process open file descriptors")
PROCESS_UPTIME = Gauge("process_uptime_seconds", "FastAPI process uptime")
