from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from fastapi.responses import Response
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import setting
from app.database import engine, get_db
# from app.models import MonitoredService
from app.observability.collector import InfrastructureCollector
from app.observability.viewer_metrics import router as viewer_router
from app.observability.schemas import (
    DatabaseResponse,
    HealthResponse,
    InfrastructureResponse,
    ObservabilitySummary,
    ServiceResponse,
)

from app.observability.metrics import REQUESTS,REQUEST_DURATION, IN_FLIGHT
router = APIRouter(tags=["observability"])
collector = InfrastructureCollector()




def _database_status() -> DatabaseResponse:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        pool = engine.pool
        return DatabaseResponse(
            status="healthy",
            dialect=engine.dialect.name,
            pool_size=pool.size() if hasattr(pool, "size") else None,
            checked_out=pool.checkedout() if hasattr(pool, "checkedout") else None,
        )
    except SQLAlchemyError:
        return DatabaseResponse(status="unhealthy", dialect=engine.dialect.name)


@router.get("/metrics", include_in_schema=False)
def metrics_endpoint() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@router.get("/api/v1/health/live", response_model=HealthResponse)
def liveness() -> HealthResponse:
    return HealthResponse(status="ok", timestamp=datetime.now(timezone.utc))


@router.get("/api/v1/health/ready", response_model=HealthResponse)
def readiness() -> HealthResponse:
    database = _database_status()
    if database.status != "healthy":
        raise HTTPException(status_code=503, detail="Database dependency is unavailable")
    return HealthResponse(status="ok", timestamp=datetime.now(timezone.utc))


@router.get("/api/v1/health", response_model=HealthResponse)
def health() -> HealthResponse:
    database = _database_status()
    return HealthResponse(status="ok" if database.status == "healthy" else "degraded",
                          timestamp=datetime.now(timezone.utc))


@router.get("/api/v1/infrastructure/summary", response_model=InfrastructureResponse)
def infrastructure_summary() -> InfrastructureResponse:
    return InfrastructureResponse(**collector.snapshot())


@router.get("/api/v1/infrastructure/{resource}")
def infrastructure_resource(resource: str) -> Any:
    if resource not in {"cpu", "memory", "disk", "network", "process"}:
        raise HTTPException(status_code=404, detail="Unknown infrastructure resource")
    snapshot = collector.snapshot()
    return snapshot.get(resource)


@router.get("/api/v1/observability/summary", response_model=ObservabilitySummary)
def observability_summary() -> ObservabilitySummary:
    return ObservabilitySummary(
        service=setting.SERVICE_NAME,
        environment=setting.APP_ENV,
        collector=collector.snapshot().get("collector", {}),
        database=_database_status(),
    )


router.include_router(viewer_router)

