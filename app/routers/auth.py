from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependency.current_user import get_current_user
from app.models import RefreshToken, User
from app.schemas import LoginRequest, RefreshRequest, TokenResponse, UserCreate, UserResponse
from app.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.observability.metrics import AUTH_ATTEMPTS

router = APIRouter(tags=["auth"])


def _tokens_for_user(user: User, db: Session) -> TokenResponse:
    refresh_token, token_hash, expires_at = create_refresh_token(user.id)
    db.add(RefreshToken(user_id=user.id, token_hash=token_hash, expires_at=expires_at))
    db.commit()
    return TokenResponse(access_token=create_access_token(user.id), refresh_token=refresh_token)


@router.post("/signup", response_model=UserResponse, status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db)):
    existing = db.scalar(
        select(User).where((User.username == data.username) | (User.email == data.email))
    )
    if existing:
        raise HTTPException(status_code=409, detail="username or email already exists")
    user = User(
        username=data.username,
        email=data.email,
        password=hash_password(data.password),
        role="USER",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/signin", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == data.username))
    if not user or not verify_password(data.password, user.password):
        AUTH_ATTEMPTS.labels(outcome="failure").inc()
        raise HTTPException(status_code=401, detail="invalid username or password")
    AUTH_ATTEMPTS.labels(outcome="success").inc()
    return _tokens_for_user(user, db)


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    token = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(data.refresh_token)
        )
    )
    now = datetime.now(timezone.utc)
    expires_at = (
        token.expires_at.replace(tzinfo=timezone.utc)
        if token and token.expires_at.tzinfo is None
        else token.expires_at if token else None
    )
    if not token or token.revoked_at is not None or expires_at <= now:
        raise HTTPException(status_code=401, detail="invalid or expired refresh token")
    token.revoked_at = now
    user = db.get(User, token.user_id)
    if not user:
        db.rollback()
        raise HTTPException(status_code=401, detail="user not found")
    db.commit()
    return _tokens_for_user(user, db)


@router.get("/me", response_model=UserResponse)
def current_user(user_id: int = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="user not found")
    return user
