import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from app.config import setting


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=setting.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, setting.SECRET_KEY, algorithm="HS256")


def create_refresh_token(user_id: int) -> tuple[str, str, datetime]:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=setting.REFRESH_TOKEN_EXPIRE_DAYS)
    token = secrets.token_urlsafe(48)
    return token, hash_refresh_token(token), expires_at


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def decode_access_token(token: str) -> dict:
    payload = jwt.decode(token, setting.SECRET_KEY, algorithms=["HS256"])
    if payload.get("type", "access") != "access":
        raise jwt.InvalidTokenError("invalid token type")
    return payload


def create_playback_token(user_id: int, video_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "video_id": str(video_id),
        "type": "playback",
        "iat": now,
        "exp": now + timedelta(minutes=setting.PLAYBACK_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, setting.SECRET_KEY, algorithm="HS256")


def decode_playback_token(token: str, video_id: int) -> dict:
    payload = jwt.decode(token, setting.SECRET_KEY, algorithms=["HS256"])
    if payload.get("type") != "playback" or payload.get("video_id") != str(video_id):
        raise jwt.InvalidTokenError("invalid playback token")
    return payload
