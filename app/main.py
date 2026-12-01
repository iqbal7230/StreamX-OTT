import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from app.database import Base, engine
from app import models
from app.routers.auth import router as auth_router
from app.routers.user import router as user_router
from app.routers.post import router as post_router
from app.routers.observability import collector, router as observability_router
from app.routers.video import router as video_router
from app.routers.analytics import router as analytics_router

from app.config import setting
import jwt

from fastapi.responses import JSONResponse
from fastapi.openapi.utils import get_openapi
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger(__name__)

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://my-ott-frontend.s3-website.ap-south-1.amazonaws.coma",
]



@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        await asyncio.to_thread(Base.metadata.create_all, bind=engine)
    except SQLAlchemyError:
        logger.exception("Database schema initialization failed")
    if setting.METRICS_ENABLED:
        await asyncio.to_thread(collector.collect)
        task = asyncio.create_task(_collect_periodically())
    else:
        task = None
    try:
        yield
    finally:
        if task:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


async def _collect_periodically() -> None:
    while True:
        await asyncio.sleep(setting.COLLECTION_INTERVAL_SECONDS)
        await asyncio.to_thread(collector.collect)


app = FastAPI(
    swagger_ui_parameters={"persistAuthorization": True},
    lifespan=lifespan,
)

PUBLIC_PATHS={
     "/",
    "/api/v1/auth/signin",
    "/api/v1/auth/signup",
    "/api/v1/auth/refresh",
    "/api/v1/analytics/events",
    "/docs",
    "/openapi.json",
    "/redoc",
    "/metrics",
    "/api/v1/health/live",
    "/api/v1/health/ready",
    "/api/v1/health",
}

@app.middleware("http")
async def observe(request: Request, call_next):
    from app.observability.middleware import observe_request
    return await observe_request(request, call_next)


@app.middleware("http")
async def authenticate(request : Request, call_next):

    if request.method == "OPTIONS":
        return await call_next(request)
    
    is_public_catalog = (
        request.method == "GET"
        and (
            request.url.path == "/api/v1/videos"
            or (
                request.url.path.startswith("/api/v1/videos/")
                and request.url.path.split("/")[4].isdigit()
                and request.url.path.count("/") == 4
            )
        )
    )
    is_signed_hls_request = (
        request.method == "GET"
        and "/hls/" in request.url.path
        and bool(request.query_params.get("token"))
    )
    auth_header = request.headers.get("Authorization")
    if auth_header:
        schema, _, token = auth_header.partition(" ")
        if schema.lower() == "bearer" and token.strip():
            try:
                payload = jwt.decode(token, setting.SECRET_KEY, algorithms=["HS256"])
                user_id = payload.get("sub")
                if user_id:
                    request.state.user_id = user_id
            except jwt.PyJWTError:
                if not (request.url.path in PUBLIC_PATHS or is_public_catalog or is_signed_hls_request):
                    return JSONResponse(
                        status_code=401,
                        content={"detail": "Invalid or expired token"}
                    )
        elif not (request.url.path in PUBLIC_PATHS or is_public_catalog or is_signed_hls_request):
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid authorization header"}
            )
    elif not (request.url.path in PUBLIC_PATHS or is_public_catalog or is_signed_hls_request):
        return JSONResponse(
            status_code=401,
            content={"detail": "Authentication required"}
        )

    response = await call_next(request)
    return response


# Register CORSMiddleware LAST so it is the outermost middleware and wraps
# all responses, including 401s from authenticate and error responses.
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error processing %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )



# configuration of swagger api docs for authentication with token
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        routes=app.routes,
    )

    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }
    }

    # Apply authentication globally in Swagger documentation
    openapi_schema["security"] = [
        {"BearerAuth": []}
    ]

    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi


@app.get("/")
async def root():
    return {"message": "Server Up"}

app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(user_router, prefix="/api/v1/user")
app.include_router(post_router, prefix="/api/v1/post")
app.include_router(observability_router)
app.include_router(video_router, prefix="/api/v1")
app.include_router(analytics_router)
