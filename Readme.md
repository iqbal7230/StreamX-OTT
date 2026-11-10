# OTT API observability

This FastAPI service exposes application request metrics and host/process
infrastructure metrics for Prometheus. It does not provide streaming QoE,
viewer, CDN, advertising, or business analytics.

## Local development

1. Copy `.env.example` to `.env` and replace all placeholder credentials.
   The application uses MySQL through PyMySQL. Ensure the configured MySQL
   database and user already exist before starting the API.
2. Install dependencies with `uv sync`.
3. Start the API with `uv run uvicorn app.main:app --reload`.
4. Open `/docs` or scrape `http://localhost:8000/metrics`.

Run the API and MySQL locally:

```powershell
Copy-Item .env.example .env
# Edit .env with the existing MySQL host, database, user, password, and secret.
uv sync
uv run uvicorn app.main:app --reload
```

The default connection is assembled from `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER`, and `DB_PASSWORD` as a `mysql+pymysql` SQLAlchemy URL. Passwords
containing characters such as `@`, `:`, `/`, or `#` are escaped automatically
when these component variables are used. If `DATABASE_URL` is set instead, it
takes precedence; URL-encode credentials in that complete URL.

## Phase 2 authentication and catalog

Apply [`migrations/002_phase2.sql`](./migrations/002_phase2.sql) once to an
existing MySQL database before starting the updated API. It adds user roles,
refresh-token storage, and the video catalog table.

Authentication endpoints:

- `POST /api/v1/auth/signup`
- `POST /api/v1/auth/signin`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/auth/me`

Video endpoints require a bearer access token for create, update, and delete.
Ready videos can be listed and retrieved publicly:

- `GET /api/v1/videos?status=ready&limit=20&offset=0`
- `GET /api/v1/videos/{video_id}`
- `POST /api/v1/videos`
- `PATCH /api/v1/videos/{video_id}`
- `DELETE /api/v1/videos/{video_id}`

## Phase 3 uploads and processing

Apply [`migrations/003_media_processing.sql`](./migrations/003_media_processing.sql)
once after the Phase 2 migration. Start Redis for the Celery queue:

```powershell
docker compose up -d redis
uv run celery -A app.celery_app.celery_app worker --pool=solo --loglevel=INFO      
```

Upload a video with an authenticated request:

```powershell
curl.exe -X POST "http://localhost:8000/api/v1/videos/upload?title=Sample" `
  -H "Authorization: Bearer <access-token>" `
  -F "file=@C:\path\to\sample.mp4"
```

The upload is streamed to `MEDIA_ROOT`, validated by extension, and queued
for FFprobe inspection and FFmpeg HLS conversion. Check a job with
`GET /api/v1/videos/jobs/{job_id}`. Completed media is available through
`GET /api/v1/videos/{video_id}/playback` and the generated HLS asset routes.
Install FFmpeg and FFprobe locally, or configure `FFMPEG_PATH` and
`FFPROBE_PATH` to their full executable paths.

## Phase 4 playback security

Playback access is separate from public catalog browsing. An authenticated
user must request playback metadata first:

```powershell
curl.exe "http://localhost:8000/api/v1/videos/<video-id>/playback" `
  -H "Authorization: Bearer <access-token>"
```

The response contains an HLS URL with a short-lived signed playback token.
The token is bound to the requested video and is required for the master
playlist, child playlists, and media segments. Do not remove the `token`
query parameter when passing HLS URLs to a player. Analytics are intentionally
not included in playback authorization itself.

## Playback analytics

Apply [`migrations/004_playback_analytics.sql`](./migrations/004_playback_analytics.sql)
once after the media-processing migration. Playback events can be submitted
anonymously with a stable client-generated session ID, or with an access token
to associate the event with a user:

```powershell
curl.exe -X POST "http://localhost:8000/api/v1/analytics/events" `
  -H "Content-Type: application/json" `
  -d '{\"video_id\":12,\"session_id\":\"session-12345\",\"client_event_id\":\"event-12345\",\"event_type\":\"playback_started\",\"occurred_at\":\"2026-10-28T10:00:00Z\"}'
```

Supported event types are `playback_started`, `playback_progress`,
`playback_completed`, and `playback_error`. Event timestamps must be within
the previous 24 hours or five minutes in the future. Client event IDs suppress
obvious duplicate submissions. Error events require `error_code`; other event
types reject it.

Authenticated clients can retrieve an aggregate summary:

```text
GET /api/v1/analytics/videos/{video_id}/summary
```

The summary includes starts, completions, errors, unique sessions, and watch
duration. It does not expose session IDs, IP addresses, tokens, or raw event
rows.

Run Prometheus and Grafana in Docker:

```powershell
docker compose up -d
```

Docker runs only the observability tools. Prometheus scrapes the locally
running API through `host.docker.internal:8000`; the API and MySQL are not
containerized. Grafana uses the internal Prometheus service URL and loads the
provisioned `OTT Observability` dashboard automatically.

- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3000` (default login: `admin` / `admin`)

The dashboard is defined in
[`grafana/dashboards/ott-observability.json`](./grafana/dashboards/ott-observability.json).
It includes request rate, P95 latency, 5xx rate, CPU, memory, disk, and
collector health, authentication, video starts, startup latency, watch
duration, rebuffering, playback errors, active-session, active-user, and
device panels.
MySQL schema creation currently happens at application startup; production
deployments should replace this with a versioned migration tool.

## Health and observability endpoints

- `GET /api/v1/health/live` is a dependency-free liveness check.
- `GET /api/v1/health/ready` checks the configured database.
- `GET /api/v1/health` reports `ok` or `degraded`.
- Authenticated infrastructure endpoints are available at
  `/api/v1/infrastructure/{summary,cpu,memory,disk,network,process}`.
- Authenticated application endpoints are available under
  `/api/v1/observability/`.
- `GET /metrics` returns Prometheus exposition format and is intentionally
  excluded from business request metrics.

## PromQL examples

```promql
sum by (route) (rate(http_requests_total[5m]))
sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 1)
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))
http_requests_in_flight
sum(rate(http_rate_limited_total[5m]))
sum by (route, status) (rate(ott_playback_requests_total[5m]))
sum by (route, reason) (rate(ott_entitlement_denials_total[5m]))
ott_playback_unique_sessions
ott_playback_average_watch_duration_seconds
ott_active_vod_users
ott_active_users
ott_active_anonymous_users
ott_active_playback_sessions_by_device
rate(ott_auth_attempts_total[5m])
rate(ott_video_starts_total[5m])
histogram_quantile(0.95, sum by (le) (rate(ott_video_startup_seconds_bucket[5m])))
rate(ott_watch_seconds_total[5m])
rate(ott_rebuffer_seconds_total[5m])
rate(ott_playback_errors_total[5m])
system_cpu_usage_percent
system_memory_usage_percent
```

Metric labels are bounded to method, normalized route, status code, service,
and environment. Playback labels are bounded to route, status, reason, and
normalized device type. User identifiers, session IDs, query strings, tokens,
and exception text are never labels.

## Limitations and hardening

`psutil` measures the process host. In Docker this may represent the
container's namespace rather than the physical host; use Prometheus Node
Exporter for remote or host-wide infrastructure in a future deployment.
Disk collection currently reports the root filesystem and network collection
reports interfaces available to the process. Metrics are process-local unless
Prometheus multiprocess mode is configured for a multi-worker deployment.
The host MySQL server must already have the configured database and user.
Use a migration system, TLS for MySQL/Prometheus, secret management, and
authenticated access to Prometheus in production.

Run focused validation with `uv run python -m compileall app` and
`uv run pytest` when tests are present. The application does not require a
production database for static validation.
