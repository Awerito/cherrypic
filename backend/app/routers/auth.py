from fastapi import APIRouter, Depends, HTTPException, Request

from app.core.security import is_admin_password, require_admin
from app.schemas.auth import Login

router = APIRouter()


@router.post("/login", status_code=204)
def login(body: Login, request: Request):
    """Start an admin session when the password matches."""
    if not is_admin_password(body.password):
        raise HTTPException(401)
    request.session["admin"] = True


@router.post("/logout", status_code=204)
def logout(request: Request):
    """End the current session."""
    request.session.clear()


@router.get("/me", status_code=204, dependencies=[Depends(require_admin)])
def me():
    """Tell the frontend whether the session is still valid."""
