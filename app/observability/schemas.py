from datetime import datetime
from typing import Any

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    timestamp: datetime


class CollectorStatusResponse(BaseModel):
    status: str
    last_success_at: datetime | None = None
    last_error: str | None = None


class InfrastructureResponse(BaseModel):
    timestamp: datetime | None = None
    cpu: dict[str, Any] | None = None
    memory: dict[str, Any] | None = None
    disk: list[dict[str, Any]] | None = None
    network: list[dict[str, Any]] | None = None
    process: dict[str, Any] | None = None
    collector: CollectorStatusResponse


class DatabaseResponse(BaseModel):
    status: str
    dialect: str
    pool_size: int | None = None
    checked_out: int | None = None


class ServiceResponse(BaseModel):
    name: str
    environment: str
    host: str
    port: int
    health_endpoint: str
    enabled: bool


class ObservabilitySummary(BaseModel):
    service: str
    environment: str
    collector: CollectorStatusResponse
    database: DatabaseResponse
