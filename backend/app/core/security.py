import secrets

from fastapi import HTTPException, Request

from app.core import config


def is_admin_password(password: str) -> bool:
    # constant-time comparison: response time must not leak the password
    return secrets.compare_digest(password.encode(), config.ADMIN_PASSWORD.encode())


def require_admin(request: Request):
    """Reject the request unless it carries an admin session."""
    if not request.session.get("admin"):
        raise HTTPException(401)
