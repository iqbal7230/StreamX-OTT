from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import RoleUpdateRequest, UserResponse
from app.dependency.current_user import get_current_user, require_admin

router = APIRouter()

# user update email (for self)
@router.put("/change")
def update_user(email: str, user_id: int = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="user not found")
    user.email = email
    db.commit()
    return {
        "message": "user updated successfully",
        "user_id": user.id,
        "user_email": user.email,
        "role": user.role,
    }


# update user role (ADMIN ONLY)
@router.put("/{target_user_id}/role", response_model=UserResponse)
def update_user_role(
    target_user_id: int,
    data: RoleUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    target = db.get(User, target_user_id)
    if not target:
        raise HTTPException(status_code=404, detail="user not found")
    target.role = data.role.upper()
    db.commit()
    db.refresh(target)
    return target


# user delete (ADMIN ONLY)
@router.delete("/delete/{id}")
def delete_user(
    id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="user not found")
    db.delete(user)
    db.commit()
    return {
        "message": "user deleted",
    }


# get all users (ADMIN ONLY)
@router.get("/users")
def all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    users = db.query(User).all()
    return users
