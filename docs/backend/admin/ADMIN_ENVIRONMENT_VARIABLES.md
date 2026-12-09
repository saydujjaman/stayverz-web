# Environment variables (Admin console)

This page matches the root `.env.example` one for one. Copy that file to
`.env.local` (git-ignored by `.env*` in `.gitignore`; only `.env.example` is
committed) and fill in the values.

All variables are read and validated in `config/env.ts`, the only module that
reads configuration from `process.env`. Configuration problems are logged once
at server start (`instrumentation.ts`), and production never falls back to
sample data.

Backend secrets (database, storage, payment gateway, TOTP encryption key,
email, JWT signing keys) belong to the backend's own environment and never to
the Next.js app. The frontend holds no secret of its own: it forwards the
user's session token, which the backend issues at sign-in.

## Public variables

Inlined into the build by Next.js (`NEXT_PUBLIC_` prefix). Never put a secret here.

| Variable | Required | Example | Source | Purpose |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes when `STAYVERZ_API_MODE=api` | `https://api.styverze.com` | Backend Team, per environment | Origin of the Node.js REST API, with no path: endpoint paths already include `/api/v1` (`config/api.ts`). Validated as an absolute `http(s)` origin. An empty or invalid value makes every API call fail with "The Stayverz API isn't configured for this environment", and the problem is logged at start. Read at build time, so a change needs a rebuild. Used only by the server-side API client, never by browser code. |

## Server-only variables

Never sent to the browser.

| Variable | Required | Example | Source | Purpose |
| --- | --- | --- | --- | --- |
| `STAYVERZ_API_MODE` | Yes in every deployed environment | `api` | Frontend team | `api` = real backend for data and sign-in. `mock` = sample data and demo sign-in, local development only. Unset: `mock` in development, `api` on production builds. Production builds always read data from the API; `mock` there disables sign-in with a clear message (no silent sample data). Any other value disables sign-in. |
| `STAYVERZ_DEMO_PASSWORD` | No | empty | Frontend team | Development only: shared password of the mock demo accounts (`host@`, `co-host@`, `guest@`, `admin@`, `superadmin@login.com`). At least 8 characters; empty uses the development default `stayverz-demo`. Ignored in API mode and on production builds. Never a real credential. |
| `STAYVERZ_MOCK_PERSIST` | No | empty | Frontend team | Development only: `off` stops the mock adapters saving changes to `.mock-data/`. Empty = saving on. Never active during `next build` or in API mode. |

## Not variables

- Realtime/WebSocket URL: the backend returns it with each ticket from
  `POST /realtime/ticket` (`url`, `ticket`, `expiresAt`), so it is not a
  frontend variable. The Backend Team configures it on their side.
- Signed file and export download URLs: returned per request.
- Session cookie name and lifetime: constants in `config/session.ts`
  (`stayverz_session`, 7 days).
- `NODE_ENV`, `NEXT_PHASE`, `NEXT_RUNTIME`: set by Next.js. Do not add them to
  `.env.local`. `NODE_ENV=production` (`next build`/`next start`) enables Secure
  cookies and the production guards.

## Examples

Local development with sample data (the `.env.example` defaults):

```
NEXT_PUBLIC_API_BASE_URL=
STAYVERZ_API_MODE=mock
STAYVERZ_DEMO_PASSWORD=
STAYVERZ_MOCK_PERSIST=
```

Connecting a local backend:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
STAYVERZ_API_MODE=api
```

Production:

```
NEXT_PUBLIC_API_BASE_URL=https://api.styverze.com
STAYVERZ_API_MODE=api
```
