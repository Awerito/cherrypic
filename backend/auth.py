import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

import settings

router = APIRouter(prefix="/api")


def require_admin(request: Request):
    """Reject the request unless it carries an admin session."""
    if not request.session.get("admin"):
        raise HTTPException(401)


class Login(BaseModel):
    password: str


@router.post("/login", status_code=204)
def login(body: Login, request: Request):
    """Start an admin session when the password matches."""
    # constant-time comparison: response time must not leak the password
    if not secrets.compare_digest(
        body.password.encode(), settings.ADMIN_PASSWORD.encode()
    ):
        raise HTTPException(401)
    request.session["admin"] = True


@router.post("/logout", status_code=204)
def logout(request: Request):
    """End the current session."""
    request.session.clear()


@router.get("/me", status_code=204, dependencies=[Depends(require_admin)])
def me():
    """Tell the frontend whether the session is still valid."""
