"""Models package — CRM data shapes."""
from backend.models.requests import (
    GoogleCallbackRequest,
    LoginRequest,
    SignupRequest,
)
from backend.models.responses import (
    MessageResponse,
    PaginatedResponse,
    StatsResponse,
    UserResponse,
)

__all__ = [
    "GoogleCallbackRequest",
    "LoginRequest",
    "SignupRequest",
    "MessageResponse",
    "PaginatedResponse",
    "StatsResponse",
    "UserResponse",
]
