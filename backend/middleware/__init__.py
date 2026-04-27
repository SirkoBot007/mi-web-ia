"""ASGI middleware registered in backend/server.py.

Execution order (outermost first — ASGI onion model):
  1. BodySizeLimitMiddleware -- rejects oversized requests before processing
  2. RequestIDMiddleware     -- sets X-Request-ID correlation for all logs
  3. CORSMiddleware          -- (from FastAPI/Starlette, not in this package)

Middleware added last in server.py runs first due to the onion model.
"""
