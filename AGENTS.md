# PropNex CRM — Agent Guide

## Project Overview

PropNex CRM is a full-stack real estate CRM application. It supports lead management, pipeline tracking, property listings, automated workflows, and listing feed connectors. It is built with **FastAPI** (backend) + **React/TypeScript** (frontend) + **MongoDB**.

---

## Repository Structure

```
/app/
├── backend/                 # FastAPI backend (Python 3.11+)
│   ├── core/                # Auth helpers, JWT utilities
│   ├── dal/                 # Data-access layer (DB queries only)
│   │   ├── helpers.py       # Shared: clean_doc()
│   │   ├── crm_leads.py     # Leads collection DAL
│   │   ├── dashboard.py     # Analytics/stats aggregations
│   │   ├── feeds.py         # Feed connector DAL
│   │   └── ...              # users, properties, etc.
│   ├── models/              # Pydantic request/response models
│   │   ├── crm.py           # Lead, Deal, Property models
│   │   └── responses.py     # UserResponse, etc.
│   ├── routes/              # FastAPI routers (thin — delegate to services/DAL)
│   │   ├── auth.py          # Login, register, Google OAuth
│   │   ├── leads.py         # CRUD + assign + import
│   │   ├── dashboard.py     # /api/dashboard/stats + weekly-trend
│   │   ├── feeds.py         # Feed connector endpoints
│   │   ├── workflows.py     # Automation rules
│   │   ├── pipeline.py      # Deal kanban
│   │   ├── properties.py    # Property listings
│   │   ├── users.py         # User management
│   │   └── password_reset.py
│   ├── services/            # Business logic (orchestration layer)
│   │   ├── crm_leads_service.py   # Lead creation with auto-deal, CSV/XLSX import
│   │   ├── feeds_service.py       # Feed sync engine (map + upsert)
│   │   └── workflows_service.py   # Rule execution engine
│   ├── database.py          # Motor async MongoDB collections
│   ├── dependencies.py      # Shared FastAPI dependencies (auth guards)
│   └── server.py            # App factory, router registration, CORS, lifespan
│
└── frontend/                # React + TypeScript + Vite + Tailwind CSS
    └── src/
        ├── components/      # Shared UI components
        │   ├── Layout.tsx   # App shell with sidebar navigation
        │   ├── AuthGuard.tsx
        │   ├── StatusBadge.tsx     # Reusable lead/property status pill
        │   ├── IntegrationsTab.tsx # Self-contained Twilio+Email config
        │   └── CustomFieldsTab.tsx # Self-contained custom field management
        ├── contexts/
        │   ├── AuthContext.tsx  # JWT auth + Google OAuth + axios `api` instance
        │   └── ThemeContext.tsx
        ├── lib/
        │   ├── constants.ts     # CRM constants: statuses, colors, roles
        │   ├── feed-constants.ts # Feed connector constants (PRESETS, METHODS, etc.)
        │   ├── permissions.ts
        │   └── utils.ts
        ├── pages/           # Route-level page components
        │   ├── Dashboard.tsx
        │   ├── Leads.tsx
        │   ├── LeadDetail.tsx
        │   ├── Properties.tsx
        │   ├── PropertyDetail.tsx
        │   ├── Pipeline.tsx
        │   ├── Activities.tsx
        │   ├── Tasks.tsx
        │   ├── Workflows.tsx
        │   ├── FeedConnector.tsx
        │   ├── Settings.tsx
        │   ├── Team.tsx
        │   ├── Login.tsx
        │   ├── ForgotPassword.tsx
        │   ├── ResetPassword.tsx
        │   └── Capture.tsx / PublicForm.tsx
        └── App.tsx          # React Router routes + lazy loading
```

---

## Architecture — Request Flow

```
HTTP Request
    → FastAPI Route  (input validation, auth guard, thin logic)
    → Service Layer  (orchestration, business rules)
    → DAL Layer      (pure MongoDB queries, returns clean dicts)
    → MongoDB
```

**Key rules:**
- Routes must not contain raw `db.get_*_collection()` calls.
- Services orchestrate across multiple DAL calls.
- DAL functions always call `clean_doc()` to strip `_id`.

---

## Authentication

- JWT Bearer tokens (via `Authorization: Bearer <token>` header).
- Roles: `admin > manager > agent`.
- `get_current_user_dep` — any logged-in user.
- `require_manager` — manager or admin only.
- `require_admin` — admin only.
- Google OAuth via `/api/auth/google` (Emergent-managed).

---

## Key API Endpoints

### Authentication & Authorization
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Email/password login |
| POST | /api/auth/register | New user registration |
| POST | /api/auth/google | Google OAuth login |
| GET | /api/auth/me | Get current user profile |

### Dashboard & Stats
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/dashboard/stats | Aggregated KPIs (role-specific) |
| GET | /api/admin/stats | Admin panel statistics |

### Leads
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/leads | List leads (paginated, filtered) |
| POST | /api/leads | Create lead + auto pipeline deal |
| GET | /api/leads/{id} | Get lead details |
| PUT | /api/leads/{id} | Update lead |
| DELETE | /api/leads/{id} | Delete lead |
| POST | /api/leads/{id}/assign | Reassign lead to agent |
| POST | /api/leads/import | CSV/XLSX bulk import |
| POST | /api/leads/round-robin-assign | Bulk assign to agents |

### Properties
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/properties | List properties (filterable) |
| POST | /api/properties | Create property |
| GET | /api/properties/{id} | Get property details |
| PUT | /api/properties/{id} | Update property |
| DELETE | /api/properties/{id} | Delete property |

### Pipeline (Deals)
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/pipeline | List deals (filterable by lead_id) |
| POST | /api/pipeline | Create deal |
| PUT | /api/pipeline/{id}/stage | Move deal to new stage |
| DELETE | /api/pipeline/{id} | Delete deal |

### AI Services
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/ai/config | Get AI model config and available models |
| POST | /api/ai/config | Set AI model (admin only) |
| POST | /api/ai/score/{lead_id} | Generate AI score for lead |
| POST | /api/ai/match/{lead_id} | Find matching properties for lead |
| POST | /api/ai/property-description/{property_id} | Generate AI property description |

### Custom Fields
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/custom-fields | List custom field definitions |
| POST | /api/custom-fields | Create custom field (admin only) |
| PUT | /api/custom-fields/{field_id} | Update custom field (admin only) |
| DELETE | /api/custom-fields/{field_id} | Delete custom field (admin only) |

### Integrations
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/integrations/twilio/config | Get Twilio config |
| POST | /api/integrations/twilio/config | Save Twilio credentials (admin) |
| POST | /api/integrations/twilio/test | Test Twilio connection |
| GET | /api/integrations/twilio/templates | Get message templates |
| POST | /api/integrations/twilio/send-sms | Send SMS to lead |
| POST | /api/integrations/twilio/send-whatsapp | Send WhatsApp to lead |
| GET | /api/integrations/twilio/history | Get message history |
| GET | /api/integrations/email/config | Get email config |
| POST | /api/integrations/email/config | Save email credentials (admin) |
| POST | /api/integrations/email/test | Test email connection |

### Feed Connectors
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/feeds | List feed connectors |
| POST | /api/feeds | Create feed connector (admin) |
| PUT | /api/feeds/{id} | Update feed connector |
| DELETE | /api/feeds/{id} | Delete feed connector |
| POST | /api/feeds/{id}/webhook | Receive webhook payload |
| POST | /api/feeds/{id}/pull | Trigger API pull |
| POST | /api/feeds/{id}/test | Test feed mapping |

### Workflows
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/workflows/rules | List automation rules |
| POST | /api/workflows/rules | Create rule (admin) |
| PUT | /api/workflows/rules/{id} | Update rule |
| DELETE | /api/workflows/rules/{id} | Delete rule |
| POST | /api/workflows/run | Execute active rules |
| GET | /api/workflows/log | Get execution log |

### Public Endpoints (No Auth)
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/public/capture | Public lead capture form |
| POST | /api/public/newsletter | Newsletter subscription |

---

## Database Collections

| Collection | Purpose |
|------------|---------|
| `users` | User accounts with roles |
| `leads` | CRM leads |
| `properties` | Property listings |
| `deals` | Pipeline deals (links lead → property) |
| `activities` | Interaction log for leads |
| `tasks` | Agent follow-up tasks |
| `workspace_config` | Key/value workspace settings |
| `feed_connectors` | Feed configuration |
| `feed_sync_log` | Feed sync history |
| `workflow_rules` | Automation rule definitions |
| `workflow_log` | Rule execution history |

---

## Permissions Matrix

| Feature | Admin | Manager | Agent |
|---------|-------|---------|-------|
| Dashboard | All data | All data + team stats | Own data only |
| Leads — view | All | All | Own assigned only |
| Leads — create/edit | Yes | Yes | Yes (own) |
| Leads — delete | Yes | Yes | No |
| Leads — assign/bulk/import | Yes | Yes | No |
| Properties — CRUD | Yes | Yes | Yes |
| Properties — delete | Yes | Yes | No |
| Pipeline — view/edit | All | All | Own deals only |
| Tasks — view/edit | All | All | Own assigned only |
| Activities | Yes | Yes | Yes |
| Workflows | CRUD rules | View/run | No access |
| Team management | CRUD users | View | No access |
| Feed Connector | Yes | No | No |
| Settings | Yes | No | No |
| Admin panel | Yes | No | No |
| Custom fields | CRUD | View | View |
| Integrations config | Yes | No | No |
| Send SMS/WhatsApp/Email | Yes | Yes | Yes |
| AI scoring/matching | Yes | Yes | Yes |

---

## CRM Customization

To customize this CRM for a different real estate agency:

### Workspace Configuration (Settings page or API)

| Setting | API Endpoint | What to Customize |
|---------|-------------|-------------------|
| Pipeline stages | `PUT /api/workspace/config/pipeline_stages` | Stage names, colors, order |
| Lead sources | `PUT /api/workspace/config/lead_sources` | Where leads come from |
| Property types | `PUT /api/workspace/config/property_types` | Property categories |
| Auto-assign | `PUT /api/public/workspace-settings` | Enable/disable round-robin for public form leads |
| Workflow rate limits | `PUT /api/workflows/rate-limits` | Max messages per lead per day/week |
| AI model | `POST /api/ai/config` | Select AI provider and model |

### Custom Fields

Add dynamic fields to leads or properties without code changes via Settings > Custom Fields or `POST /api/custom-fields`.

### Branding

| What | Where |
|------|-------|
| App title | `frontend/index.html` title tag |
| Theme/colors | `frontend/src/contexts/ThemeContext.tsx` CSS variables |
| Message templates | Integrations tab in Settings |

---

## Dev Notes

- Backend runs on port `8001` (supervisor-managed). Never change this.
- Frontend runs on port `3000` (supervisor-managed). Never change this.
- All API routes MUST be prefixed with `/api`.
- Use `MONGO_URL` and `DB_NAME` env vars; never hardcode.
- Use `REACT_APP_BACKEND_URL` in frontend for all API calls.
- MongoDB documents must exclude `_id` in all responses (use `clean_doc()`).
- Restart supervisor only after `.env` changes or new package installs.
