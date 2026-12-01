from urllib.parse import quote

from pydantic import Field, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str | None = None
    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_NAME: str = "ott"
    DB_USER: str = "ott"
    DB_PASSWORD: str = ""
    SECRET_KEY: str = Field(min_length=16)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PLAYBACK_TOKEN_EXPIRE_MINUTES: int = 15
    APP_ENV: str = "development"
    SERVICE_NAME: str = "ott-api"
    METRICS_ENABLED: bool = True
    COLLECTION_INTERVAL_SECONDS: float = Field(default=15.0, gt=0)
    MEDIA_ROOT: str = "media"
    MAX_UPLOAD_SIZE_MB: int = Field(default=2048, gt=0)
    FFMPEG_PATH: str = "ffmpeg"
    FFPROBE_PATH: str = "ffprobe"
    FFMPEG_TIMEOUT_SECONDS: int = Field(default=3600, gt=0)
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"

    # AWS S3 Settings
    S3_ACCESS_KEY: str | None = Field(default=None, alias="s3_access_key")
    S3_SECRET_KEY: str | None = Field(default=None, alias="s3_secret_key")
    S3_BUCKET_NAME: str | None = Field(default=None, alias="s3_bucket_name")
    S3_REGION_NAME: str | None = Field(default="ap-south-1", alias="s3_region_name")

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
        populate_by_name=True,
    )

    @computed_field
    @property
    def s3_region(self) -> str:
        if self.S3_REGION_NAME and self.S3_REGION_NAME.strip():
            return self.S3_REGION_NAME.strip()
        return "ap-south-1"

    @computed_field
    @property
    def s3_enabled(self) -> bool:
        return bool(
            self.S3_ACCESS_KEY
            and self.S3_SECRET_KEY
            and self.S3_BUCKET_NAME
        )

    @computed_field
    @property
    def database_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return (
            f"mysql+pymysql://{quote(self.DB_USER, safe='')}:{quote(self.DB_PASSWORD, safe='')}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )


setting = Settings()