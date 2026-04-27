# Backend — Agent Guide

## Directory Layout

```
backend/
├── core/
│   └── auth.py              # JWT encode/decode, password hashing
├── dal/                     # Data-access layer — DB queries ONLY
│   ├── helpers.py           # clean_doc() — strips _id
│   ├── crm_leads.py         # Leads CRUD + assign + bulk ops
│   ├── dashboard.py         # Analytics aggregation pipelines
│   ├── feeds.py             # Feed connector CRUD + sync log
│   └── (others)             # users, properties, pipeline, etc.
├── models/
│   ├── crm.py               # Pydantic models: Lead, Deal, Property
│   └── responses.py         # UserResponse, etc.
├── routes/                  # FastAPI routers — thin, no direct DB calls
├── services/                # Business logic / orchestration
│   ├── crm_leads_service.py # create_lead_with_deal(), import_leads()
│   ├── feeds_service.py     # sync_records(), map_record(), extract_records()
│   └── workflows_service.py # run_all_active_rules()
├── database.py              # Motor collection accessors
├── dependencies.py          # get_current_user_dep, require_manager, require_admin
└── server.py                # FastAPI app factory
```

## Coding Conventions

1. **No raw DB calls in routes.** Import from `dal/` or `services/`.
2. **Every DAL function must call `clean_doc()`** before returning documents.
3. **Pydantic v2** — use `model_dump()` not `.dict()`.
4. **DateTime** — always `datetime.now(timezone.utc)`, never `utcnow()`.
5. **ObjectId** — never let `_id` reach a response; always projected out.
6. **Roles**: admin → manager → agent. Use `require_manager` / `require_admin` deps.

## Environment Variables

| Variable | Source | Purpose |
|----------|--------|---------|
| `MONGO_URL` | `backend/.env` | MongoDB connection string |
| `DB_NAME` | `backend/.env` | Database name |
| `SECRET_KEY` | `backend/.env` | JWT signing key |

Never use hardcoded values. Missing env vars should fail fast (no defaults).

## Running

Supervisor manages the backend on port **8001**.

```bash
# Check logs
tail -n 100 /var/log/supervisor/backend.err.log

# Restart (only after .env changes or pip installs)
sudo supervisorctl restart backend
```

## Testing

```bash
cd /app/backend && python3 -m pytest -v
```

Test files live in `backend/tests/`.
