"""Business logic layer — orchestrates DAL calls and enforces domain rules.

Rules:
  1. Raise domain errors from core/errors.py. Routes catch and map to HTTP codes.
  2. Never import or use HTTP objects (Request, Response, HTTPException).
  3. Call DAL functions, not database.py directly.

Key design decisions:
  - JWT auth: auth_service.get_current_user decodes JWT — no server-side sessions.
  - Admin check: admin_service.verify_admin checks "admin" in user.roles (array).
  - Async bcrypt: password hashing uses asyncio.to_thread to avoid blocking.
"""
