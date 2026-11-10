import time

from fastapi import Request

from app.config import setting
from app.observability import metrics


async def observe_request(request: Request, call_next):
    if request.url.path == "/metrics":
        return await call_next(request)
    started = time.perf_counter()
    metrics.IN_FLIGHT.labels(setting.SERVICE_NAME, setting.APP_ENV).inc()
    route = "unmatched"
    status = "500"
    try:
        response = await call_next(request)
        route = getattr(request.scope.get("route"), "path", "unmatched")
        status = str(response.status_code)
        if response.status_code == 429:
            metrics.RATE_LIMITED.labels(
                route=route,
                service=setting.SERVICE_NAME,
                environment=setting.APP_ENV,
            ).inc()
        return response
    except Exception:
        metrics.UNHANDLED_EXCEPTIONS.labels(route, setting.SERVICE_NAME, setting.APP_ENV).inc()
        raise
    finally:
        metrics.REQUESTS.labels(request.method, route, status, setting.SERVICE_NAME, setting.APP_ENV).inc()
        metrics.REQUEST_DURATION.labels(request.method, route, setting.SERVICE_NAME, setting.APP_ENV).observe(
            time.perf_counter() - started
        )
        metrics.IN_FLIGHT.labels(setting.SERVICE_NAME, setting.APP_ENV).dec()
