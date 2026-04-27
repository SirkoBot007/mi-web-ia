"""Auth routes: signup, login, Google OAuth callback, session check, and logout."""
from fastapi import APIRouter, HTTPException, Request

from backend.core.errors import AppError
from backend.models.requests import GoogleCallbackRequest, LoginRequest, SignupRequest
from backend.rate_limit import limiter
from backend.routes.auth_helpers import extract_bearer_token
from backend.services import auth_service

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/signup")
@limiter.limit("10/minute")
async def signup(request: Request, body: SignupRequest):
    """Create a new user account and return JWT."""
    try:
        user_id, token = await auth_service.signup(body.email, body.password, body.name)
    except AppError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))

    # Fetch full user profile to include in response alongside the token
    user = await auth_service.get_current_user(token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user.model_dump() if user else {"user_id": user_id},
    }


@router.post("/login")
@limiter.limit("10/minute")
async def login(request: Request, body: LoginRequest):
    """Authenticate with email/password and return JWT."""
    try:
        user_id, token = await auth_service.login(body.email, body.password)
    except AppError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

    user = await auth_service.get_current_user(token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user.model_dump() if user else {"user_id": user_id},
    }


@router.post("/google/callback")
async def google_callback(body: GoogleCallbackRequest):
    """Exchange an Emergent Auth session for a local JWT."""
    try:
        user_id, token = await auth_service.google_login(body.session_id)
    except AppError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

    user = await auth_service.get_current_user(token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user.model_dump() if user else {"user_id": user_id},
    }


@router.get("/me")
async def me(request: Request):
    """Return the current user's profile from their Bearer token."""
    try:
        token = extract_bearer_token(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user = await auth_service.get_current_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    return user


@router.post("/logout")
async def logout():
    """No-op: JWT logout is client-side (discard the token)."""
    # With JWT, logout is handled client-side by discarding the token.
    # No server-side session to delete.
    return {"message": "Logged out"}
