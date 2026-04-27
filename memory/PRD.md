# PropNex CRM — Product Requirements Document

## Original Problem Statement
Production-quality refactoring of a PropNex Real Estate CRM application from a monolithic architecture to a clean, layered architecture (Routes → Services → DAL → Models), while ensuring all existing features continue to work.

## User Personas
- **Admin**: Full access — all settings, team management, integrations, delete operations
- **Manager**: Lead management, team oversight, pipeline management
- **Agent**: Own leads and tasks only (scoped access)

## Core Requirements

### Architecture Goals
- Routes: Thin, input validation and auth guards only
- Services: Business logic and orchestration
- DAL: Pure MongoDB queries, always clean `_id`
- Models: Pydantic request/response schemas

---

## What's Been Implemented

### Phase 1 — Reconnect & Restore Features (Apr 2026)
- **1A** Password reset flow: Backend `/api/auth/forgot-password` + `/api/auth/reset-password` registered in server.py; frontend routes `/forgot-password` and `/reset-password` added; "Forgot password?" link on login
- **1B** Quick login cards: Admin/Manager/Agent one-click demo login buttons on login page
- **1C** Lead reassignment dropdown: Managers/Admins can reassign leads via Select dropdown on LeadDetail
- **1D** Linked Properties card: Shows pipeline deals linked to the lead on LeadDetail page
- **Pipeline**: Added `lead_id` filter to `GET /api/pipeline`

### Phase 2 — Dead Code Removal (Apr 2026)
Removed ~32 unused files from original template:
- **Backend**: `routes/blog.py`, `routes/content.py`, `dal/blog.py`, `dal/content.py`, `services/blog_service.py`, `services/content_service.py`
- **Frontend pages**: `AdminDashboard.tsx`, `AdminLogin.tsx`, `Amenities.tsx`, `Blog.tsx`, `BlogPost.tsx`, `Contact.tsx`, `Gallery.tsx`, `Home.tsx`, `Location.tsx`, `Pricing.tsx`, `Reviews.tsx`, `Services.tsx`
- **Frontend components**: `BookingWidget.tsx`, `FAQAccordion.tsx`, `FloatingButtons.tsx`, `Footer.tsx`, `LoginModal.tsx`, `Navbar.tsx`, `ReviewCard.tsx`, `ServiceCard.tsx`
- **Frontend data/hooks**: `data/amenities.ts`, `data/bundles.ts`, `data/faq.ts`, `data/gallery.ts`, `data/locations.ts`, `data/metrics.ts`, `data/reviews.ts`, `data/services.ts`, `data/team.ts`, `hooks/useContent.ts`, `i18n/` directory, `site.config.ts`
- **Test files**: `__tests__/AdminDashboard.test.tsx`, `__tests__/Contact.test.tsx`

### Phase 3 — Backend Refactoring (Apr 2026)
- **3A** Created `backend/dal/helpers.py` with `clean_doc()` shared utility
- **3B** Created `backend/dal/crm_leads.py` (leads DAL) and `backend/services/crm_leads_service.py` (business logic including `create_lead_with_deal` and `import_leads`). Rewrote `routes/leads.py` to use these layers.
- **3C** Created `backend/dal/dashboard.py` (aggregation pipelines) and rewrote `routes/dashboard.py` to use it
- **3D** Created `backend/dal/feeds.py` (feed CRUD + sync log) and `backend/services/feeds_service.py` (sync engine: `map_record`, `sync_records`, `extract_records`). Rewrote `routes/feeds.py` to use these layers.
- **3E** Created `backend/services/workflows_service.py` (rule execution engine). Rewrote `routes/workflows.py` to use it.

### Phase 4 — Frontend Refactoring (Apr 2026)
- **4A** Created `frontend/src/lib/constants.ts` — CRM status constants, colors, roles, `toTitleCase`
- **4B** Created `frontend/src/components/StatusBadge.tsx` — reusable status pill component
- **4C** Created `frontend/src/components/IntegrationsTab.tsx` — self-contained Twilio + Email config, extracted from Settings.tsx
- **4D** Created `frontend/src/components/CustomFieldsTab.tsx` — self-contained custom field management, extracted from Settings.tsx
- **4E/F** Created `frontend/src/lib/feed-constants.ts` — shared feed constants (PRESETS, METHODS, TRANSFORMS, UNIT_TYPES, STD_CRM_FIELDS), extracted from FeedConnector.tsx
- Settings.tsx reduced from ~860 to ~500 lines by using IntegrationsTab and CustomFieldsTab components
- TypeScript errors fixed: `Parameter 'p' implicitly has any type` — resolved by adding type annotations

### Phase 5 — AGENTS.md (Apr 2026)
- Rewrote `/app/AGENTS.md`, `/app/backend/AGENTS.md`, `/app/frontend/AGENTS.md` to accurately document the CRM

### Bug Fixes (Previous Session — Apr 2026)
- Dynamic pipeline stages (Settings + Pipeline.tsx)
- Dynamic lead sources (Settings + Leads.tsx)
- Lead deletion with confirmation (LeadDetail.tsx)
- Inline role editing for team members (Settings.tsx)
- Profile Save button (Settings.tsx)
- AI model dropdown fix (Settings.tsx)
- Lead source Title Case formatting
- Settings "Open" button for lead capture URL
- Dashboard pie chart label clipping fix
- XLSX/XLS import support (Leads.tsx + backend)
- Link lead to property (PropertyDetail.tsx)

---

## Prioritized Backlog

### P0 — In Progress / Next
None — Phase 1-5 complete.

### P1 — Upcoming
- Phase 6 Final Verification: Full `pytest` suite + 30-item manual checklist

### P2 — Future Enhancements
- Extract `FeedDialog` and `FeedCard` from FeedConnector.tsx into separate component files
- Apply `clean_doc()` helper to remaining route files (activities.py, custom_fields.py, properties.py, users.py)
- Add `backend/tests/` coverage for refactored DAL/Service layers
- Add round-robin auto-assign feature using pipeline deals
- Mobile-responsive improvements
- Email template editor in IntegrationsTab

---

## Architecture

```
/app/
├── backend/
│   ├── core/               # Auth/JWT utilities
│   ├── dal/                # DB queries only
│   │   ├── helpers.py      # clean_doc()
│   │   ├── crm_leads.py
│   │   ├── dashboard.py
│   │   └── feeds.py
│   ├── models/             # Pydantic schemas
│   ├── routes/             # FastAPI routers (thin)
│   ├── services/           # Business logic
│   │   ├── crm_leads_service.py
│   │   ├── feeds_service.py
│   │   └── workflows_service.py
│   ├── database.py
│   ├── dependencies.py
│   └── server.py
└── frontend/
    └── src/
        ├── components/
        │   ├── StatusBadge.tsx
        │   ├── IntegrationsTab.tsx
        │   └── CustomFieldsTab.tsx
        ├── lib/
        │   ├── constants.ts
        │   └── feed-constants.ts
        └── pages/
```

## Test Credentials
- Admin: `admin@propnex.com` / `admin123`
- Manager: `manager@propnex.com` / `admin123`
- Agent: `agent1@propnex.com` / `admin123`
