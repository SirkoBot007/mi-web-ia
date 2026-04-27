"""Integration tests exercising the full stack (routes -> services -> DAL).

Mock strategy: mock at the database layer, not services. conftest.py patches
every backend.database.get_*_collection to return a FakeCollection. Services
and DAL code run for real — only the MongoDB driver is replaced.

Rate limiting is disabled globally via ``limiter.enabled = False``.

Run: ``python3 -m pytest backend/tests/ -v``
"""
