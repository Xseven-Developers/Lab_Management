from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db.models import User, LoginHistory, Laboratory, Location
from app.core.security import (
    verify_password, hash_password, create_access_token,
    create_refresh_token, get_current_user
)
from app.core.permissions import get_user_permissions, get_user_actions, MENU_CATALOG

router = APIRouter(prefix="/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    ip = request.client.host if request.client else "127.0.0.1"
    if not user or not verify_password(payload.password, user.password_hash):
        db.add(LoginHistory(
            lab_id=user.lab_id if user else None,
            user_id=user.id if user else None,
            username=payload.username.strip(),
            ip=ip,
            device=request.headers.get("user-agent", "Web")[:180],
            success=False,
        ))
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    if not user.role or user.role.code != "tadmin":
        lab = db.query(Laboratory).filter(Laboratory.id == user.lab_id).first()
        if lab and lab.status != "active":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Laboratory subscription is suspended. Please contact platform administrator.")
        if lab and lab.subscription_expiry and lab.subscription_expiry < date.today():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Laboratory subscription has expired. Please contact platform administrator.")

    user.last_login_at = datetime.utcnow()
    db.add(LoginHistory(
        lab_id=user.lab_id,
        user_id=user.id,
        username=user.username,
        ip=ip,
        device=request.headers.get("user-agent", "Web")[:180],
        success=True,
    ))
    db.commit()

    token_data = {"sub": str(user.id), "lab_id": user.lab_id}
    return {
        "access_token": create_access_token(token_data),
        "refresh_token": create_refresh_token(token_data),
        "token_type": "bearer",
    }


@router.get("/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lab = db.query(Laboratory).filter(Laboratory.id == user.lab_id).first()
    loc = db.query(Location).filter(Location.id == user.location_id).first() if user.location_id else None
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "lab_id": user.lab_id,
        "lab_name": lab.name if lab else "Lab Software",
        "role_code": user.role.code if user.role else "reception",
        "role_name": user.role.name if user.role else "User",
        "location_id": user.location_id,
        "location_name": loc.name if loc else "All Centers",
        "location_code": loc.code if loc else "ALL",
        "permissions": get_user_permissions(db, user),
        "actions": get_user_actions(db, user),
        "menu_catalog": MENU_CATALOG,
    }


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
