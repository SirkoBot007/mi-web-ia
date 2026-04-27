# Frontend — Agent Guide

## Stack

- React 18 + TypeScript (Vite build)
- Tailwind CSS + shadcn/ui components
- `react-router-dom` v6 (lazy-loaded routes)
- `axios` (via `api` instance from `AuthContext`)
- `recharts` for charts
- `lucide-react` for icons

## Directory Layout

```
src/
├── components/
│   ├── ui/              # shadcn/ui primitives (Card, Button, Input, ...)
│   ├── Layout.tsx       # Sidebar shell — import this for every page
│   ├── AuthGuard.tsx    # Route protection
│   ├── StatusBadge.tsx  # Reusable status pill (lead/property)
│   ├── IntegrationsTab.tsx   # Twilio + Email config (self-contained)
│   └── CustomFieldsTab.tsx   # Custom field CRUD (self-contained)
├── contexts/
│   ├── AuthContext.tsx  # useAuth(), api (axios instance), JWT storage
│   └── ThemeContext.tsx
├── lib/
│   ├── constants.ts        # Status values, colors, roles
│   ├── feed-constants.ts   # Feed connector presets/methods
│   ├── permissions.ts
│   └── utils.ts
├── pages/               # Route-level components (default export)
├── hooks/               # use-toast, etc.
└── App.tsx              # Router with lazy imports
```

## Coding Conventions

1. **All pages** must use `<Layout title="...">` as the root element.
2. **API calls** — always use `api.get/post/put/delete` from `AuthContext`.
3. **Status colors** — use `LEAD_STATUS_STYLES` / `PROPERTY_STATUS_STYLES` from `lib/constants.ts`.
4. **Status badges** — use `<StatusBadge status={...} type="lead|property" />`.
5. **Icons** — use `lucide-react` only. Never use emoji as icons.
6. **Toast** — use `useToast()` from `hooks/use-toast`.
7. **data-testid** — every interactive element and user-facing data must have one.

## Routing

Routes are defined in `App.tsx` with `React.lazy`. Add new pages as:
```tsx
const MyPage = lazy(() => import("@/pages/MyPage"));
// Then in <Routes>:
<Route path="/my-page" element={<MyPage />} />
```

Public routes (no auth): `/login`, `/register`, `/forgot-password`, `/reset-password`, `/capture/:slug`.

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `REACT_APP_BACKEND_URL` | Backend base URL for all API calls |
| `VITE_BACKEND_URL` | Same value, available in Vite context |

## Dev Server

Supervisor manages Vite dev server on port **3000**.

```bash
# Check logs
tail -n 100 /var/log/supervisor/frontend.err.log

# Restart (only after .env changes or yarn installs)
sudo supervisorctl restart frontend
```

## Type-Checking

```bash
cd /app/frontend && npx tsc --noEmit
```

## Testing

```bash
cd /app/frontend && yarn test
```
