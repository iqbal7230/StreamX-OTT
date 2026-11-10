from fastapi import HTTPException, Request, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User


def get_current_user(request: Request) -> int:
    user_id = getattr(request.state, "user_id", None)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        return int(user_id)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=401, detail="Invalid user identity") from error


def get_current_user_optional(request: Request) -> int | None:
    user_id = getattr(request.state, "user_id", None)
    if user_id is None:
        return None
    try:
        return int(user_id)
    except (TypeError, ValueError):
        return None


def get_current_active_user(
    user_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def get_current_user_optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User | None:
    user_id = get_current_user_optional(request)
    if user_id is None:
        return None
    return db.get(User, user_id)


def require_admin(
    current_user: User = Depends(get_current_active_user),
) -> User:
    role = (current_user.role or "").upper()
    if role != "ADMIN":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


def require_user(
    current_user: User = Depends(get_current_active_user),
) -> User:
    return current_user
