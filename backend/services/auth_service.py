"""Auth business logic: signup, login, Google OAuth, and JWT-based session resolution."""
from __future__ import annotations

from typing import Optional

import httpx

from backend.auth import hash_password_async, verify_password_async
from backend.core.errors import AuthenticationError, ConflictError
from backend.core.jwt_tokens import create_access_token, decode_access_token
from backend.dal import users as dal_users
from backend.models.responses import UserResponse


async def signup(email: str, password: str, name: str, role: str = "agent") -> tuple[str, str]:
    existing = await dal_users.get_user_by_email(email)
    if existing:
        raise ConflictError("Email already registered")
    hashed = await hash_password_async(password)
    try:
        user_id = await dal_users.create_user(
            email=email,
            name=name,
            password_hash=hashed,
            auth_type="email",
            role=role,
        )
    except Exception:
        # Handles race condition: concurrent signup with same email
        raise ConflictError("Email already registered")
    token = create_access_token(user_id, role, [role])
    return user_id, token


async def login(email: str, password: str) -> tuple[str, str]:
    user = await dal_users.get_user_by_email(email)
    if not user or not user.get("password_hash"):
        raise AuthenticationError("Invalid credentials")
    if not await verify_password_async(password, user["password_hash"]):
        raise AuthenticationError("Invalid credentials")
    role = user.get("role", "agent")
    roles = user.get("roles", [role])
    token = create_access_token(user["user_id"], role, roles)
    return user["user_id"], token


async def google_login(session_id: str) -> tuple[str, str]:
    """Exchange an Emergent Auth session_id for a JWT."""
    user_info = await _exchange_google_session(session_id)
    if not user_info:
        raise AuthenticationError("Invalid Google session")
    email = user_info.get("email")
    name = user_info.get("name", email)
    picture = user_info.get("picture")

    user = await dal_users.get_user_by_email(email)
    if user:
        user_id = user["user_id"]
        role = user.get("role", "agent")
        roles = user.get("roles", [role])
    else:
        try:
            user_id = await dal_users.create_user(
                email=email,
                name=name,
                password_hash=None,
                auth_type="google",
                picture=picture,
                role="agent",
            )
        except Exception:
            # Race condition: concurrent Google login created the user
            user = await dal_users.get_user_by_email(email)
            if not user:
                raise AuthenticationError("Failed to create account")
            user_id = user["user_id"]
            role = user.get("role", "agent")
            roles = user.get("roles", [role])
            token = create_access_token(user_id, role, roles)
            return user_id, token
        role = "agent"
        roles = ["agent"]

    token = create_access_token(user_id, role, roles)
    return user_id, token


async def get_current_user(token: str) -> Optional[UserResponse]:
    payload = decode_access_token(token)
    if not payload:
        return None
    user_id = payload["sub"]
    user = await dal_users.get_user_by_id(user_id)
    if not user:
        return None
    role = user.get("role", "agent")
    roles = user.get("roles", [role])
    return UserResponse(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        picture=user.get("picture"),
        auth_type=user["auth_type"],
        role=role,
        roles=roles,
        phone=user.get("phone"),
        is_active=user.get("is_active", True),
    )


async def _exchange_google_session(session_id: str) -> Optional[dict]:
    """Exchange Emergent Auth session_id for user info via the correct API endpoint."""
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id},
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        email = data.get("email")
        if not email or not isinstance(email, str):
            return None
        return data
