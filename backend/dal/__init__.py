"""Data Access Layer — thin persistence layer over MongoDB.

Rules:
  1. No business logic (no expiry checks, no duplicate validation, no auth).
  2. No HTTP exceptions — return raw dicts or None; let services decide.
  3. No domain objects — accept primitives, return raw MongoDB dicts.
  4. Projection handling lives here — strip _id, search_terms, password_hash
     at the query level.

ID generation: UUIDs via uuid.uuid4() for most documents.
Password reset tokens use secrets.token_urlsafe(32).

Search terms: write operations compute search_terms arrays via
core/search.py and store them on documents. This enables fast $all-based
search instead of per-field $regex scans.
"""
