"""Domain error hierarchy.

These exceptions are raised in service/DAL layers and mapped to HTTP status
codes at the route layer:

  AppError (base — not raised directly)
    ConflictError        -> 409 Conflict
    AuthenticationError  -> 401 Unauthorized
    AuthorizationError   -> 403 Forbidden
    ValidationError      -> 400 Bad Request

Keeping domain errors separate from HTTP exceptions ensures the service layer
stays transport-agnostic and testable without FastAPI.
"""


class AppError(Exception):
    """Base class for domain-level errors."""
    status_code: int = 500


class ConflictError(AppError):
    """Raised when the requested operation conflicts with existing state (-> 409)."""
    status_code: int = 409


class AuthenticationError(AppError):
    """Raised when identity cannot be established or credentials are invalid (-> 401)."""
    status_code: int = 401


class AuthorizationError(AppError):
    """Raised when an authenticated actor lacks permission (-> 403)."""
    status_code: int = 403


class ValidationError(AppError):
    """Raised when business-rule validation fails outside request parsing (-> 400)."""
    status_code: int = 400
