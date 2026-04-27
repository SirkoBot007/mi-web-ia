"""Core domain utilities shared by routes and services.

No HTTP/FastAPI dependencies in this package — keeps domain logic
transport-agnostic and testable.

Modules:
    errors      -- Domain exception hierarchy (raised in service/DAL, caught in routes).
    jwt_tokens  -- HS256 JWT creation and validation. Config: SECRET_KEY,
                   JWT_ALGORITHM ("HS256"), ACCESS_TOKEN_EXPIRE_MINUTES (7 days).
    search      -- MongoDB full-text search helpers. Tokenizes strings into
                   lowercase alphanumeric tokens stored in a ``search_terms``
                   array field on each document.
"""
