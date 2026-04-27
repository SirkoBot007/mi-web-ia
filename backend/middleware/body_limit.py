"""ASGI middleware that enforces a maximum request body size."""

from __future__ import annotations

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from backend.config import settings


class BodySizeLimitMiddleware:
    """Return 413 Payload Too Large when Content-Length exceeds the configured max."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = dict(scope.get("headers", []))
        raw_length = headers.get(b"content-length", b"")
        if raw_length:
            try:
                content_length = int(raw_length)
            except (ValueError, TypeError):
                content_length = 0
            if content_length > settings.MAX_BODY_SIZE:
                response = JSONResponse(
                    {"detail": "Request body too large"},
                    status_code=413,
                )
                await response(scope, receive, send)
                return

        await self.app(scope, receive, send)
