"""HTTP route handlers — thin layer that parses requests, calls services, returns responses.

Rules:
  1. No business logic — validation and domain rules live in services.
  2. No direct DAL access — always go through a service function.
  3. Catch domain errors (core/errors.py) and map to HTTPException with status_code.
  4. Auth is Bearer token based — use auth_helpers.get_current_user(request).

Prefixes:
    auth.py           /api/auth      signup, login, google/callback, me, logout
    leads.py          /api/leads     contact, inquiry, newsletter
    admin.py          /api/admin     stats, contacts, inquiries, newsletters, users
    blog.py           /api/blog      CRUD (public read, admin write)
    content.py        /api/content   CMS content CRUD (public read, admin write)
    password_reset.py /api/auth      forgot-password, reset-password
"""
