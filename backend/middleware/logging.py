"""ASGI middleware for structured logging with X-Request-ID correlation."""

from __future__ import annotations

import contextvars
import logging
import uuid

from starlette.types import ASGIApp, Receive, Scope, Send

# ContextVar holding the current request's correlation ID.
request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar(
    "request_id", default=""
)


class RequestIDFilter(logging.Filter):
    """Inject ``request_id`` into every log record."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get("")  # type: ignore[attr-defined]
        return True


class RequestIDMiddleware:
    """Read or generate ``X-Request-ID`` and store it in a ContextVar.

    The ID is also set as a response header so callers can correlate.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return

        # Extract X-Request-ID from incoming headers (if present).
        headers = dict(scope.get("headers", []))
        raw_id = headers.get(b"x-request-id", b"").decode("latin-1").strip()
        rid = raw_id if raw_id else str(uuid.uuid4())

        token = request_id_var.set(rid)
        try:

            async def send_with_request_id(message: dict) -> None:
                if message["type"] == "http.response.start":
                    response_headers = list(message.get("headers", []))
                    response_headers.append((b"x-request-id", rid.encode("latin-1")))
                    message["headers"] = response_headers
                await send(message)

            await self.app(scope, receive, send_with_request_id)
        finally:
            request_id_var.reset(token)
