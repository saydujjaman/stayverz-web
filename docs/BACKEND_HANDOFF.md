# Backend handoff

For the Node.js team. The frontend (Next.js 16, App Router, strict TypeScript) runs today without a backend on sample data. To connect it, implement the proposed contracts and set two environment variables. Every contract here is a **proposal**: change it if needed and tell the frontend team, who update `lib/api/endpoints.ts` and `types/`.

## Documents

| Document | Covers |
|---|---|
| [API_CONTRACT.md](API_CONTRACT.md) | Envelope, errors, auth and sessions, roles, every REST endpoint, DTOs, listing draft lifecycle, uploads |
| [AI_API_CONTRACT.md](AI_API_CONTRACT.md) | AI features, the streaming endpoint and its event format |
| [WEBSOCKET_CONTRACT.md](WEBSOCKET_CONTRACT.md) | Realtime ticket, connection, events |
| [SEO_ARCHITECTURE.md](SEO_ARCHITECTURE.md) | Public routes, caching, metadata, structured data, sitemaps |
| [I18N_ARCHITECTURE.md](I18N_ARCHITECTURE.md) | Languages, dictionaries, URL strategy, `Accept-Language`, language and translation endpoints |
| [THEME_ARCHITECTURE.md](THEME_ARCHITECTURE.md) | Semantic color tokens, server theme, validation, theme endpoints |
| [ADMIN_CAPABILITIES.md](ADMIN_CAPABILITIES.md) | Admin and Super Admin features and permission overview |
| [ADMIN_API_CONTRACT.md](ADMIN_API_CONTRACT.md) | Every admin endpoint, permission checks, reason field, audit rules, public blog endpoints |

## Environment

| Variable | Where | Value |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | public | API origin, e.g. `https://api.styverze.com` (paths add `/api/v1`) |
| `STAYVERZ_API_MODE` | server | `mock` (sample data + demo sign-in) or `api`. Default: `mock` in development, `api` in production |
| `STAYVERZ_DEMO_PASSWORD` | server, development only | Demo accounts' password; ignored in production |
| `STAYVERZ_MOCK_PERSIST` | server, development only | `off` stops mock changes being saved to `.mock-data/` |

No secrets are needed by the frontend. Production builds never allow demo sign-in. Full reference, matching `.env.example`: `docs/backend/admin/ADMIN_ENVIRONMENT_VARIABLES.md`.

## How the frontend calls the API

```
UI component → hook → server action ┐
Server Component / route handler ───┴→ lib/api/<feature>.ts → services (mock | http) → lib/api/client.ts → API
```

- All API calls happen on the Next.js server; browsers never call the API directly and never see the session token.
- `lib/api/client.ts` is the only HTTP code: bearer token from the HttpOnly session cookie, 20 s timeout, standard envelope, `ApiError` for 401/403/404/409/422/429/5xx/network/timeout.
- Every response is validated at runtime against the DTOs (`services/http/*schema*.ts`); a mismatch fails with a clear error instead of rendering wrong data.
- 401 → one `POST /auth/refresh`, then sign-in.

## Implemented vs proposed

| Area | Frontend status | Backend needed |
|---|---|---|
| Host Dashboard (Today, Calendar, Listings, Reservations, Messages, Earnings, Account, Notifications) | Implemented on sample data | All host endpoints |
| Add a place (S00–S9) | Implemented on sample data | Draft, submit, status, publish, uploads, AI helpers |
| Role login and Coming soon pages | Implemented; demo accounts in development | Auth endpoints |
| AI streaming | Implemented (route, hook, cancel, errors); sample stream in mock mode | `POST /ai/stream` |
| Realtime | Client implemented; **no connection in mock mode** | Ticket endpoint and gateway |
| Public SEO routes | Data, metadata, JSON-LD, sitemaps and real 404s for unknown slugs implemented; **page designs pending** | Public SEO endpoints |
| Admin and Super Admin console (overview, finance, users, listings, reservations, coupons, offers, blog, support, settings, admin accounts, audit log) | Implemented on mock data; mock changes persist in `.mock-data/*.json` (git-ignored; delete the folder to reset; `STAYVERZ_MOCK_PERSIST=off` disables) | All `/admin/*` endpoints in ADMIN_API_CONTRACT.md, with server-side permission checks and audit logging |
| Admin operations: approvals engine and workflows, payout holds, Resolution Centre and damage fund, referrals/loyalty/wallets/gift cards, providers/Assistance/Experiences, reports and host statement | Implemented on mock data (`services/mock/admin-ops.ts`); traceability in `docs/ADMIN_SRS_COMPLIANCE.md` | "Operations" endpoints in ADMIN_API_CONTRACT.md; payment execution, notifications, scheduler (24 h guest deadline, daily payouts), fraud signals |
| Host Journey ← admin listing configuration | Wired in mock mode (`lib/listing-config/apply.ts`); custom-field answers in `DraftValues.custom` | Return `customFields` with drafts, accept `values.custom`, apply the same option rules server-side |
| Public blog (`/blog`, `/blog/[slug]`) | Implemented; published articles only | `GET /public/blog/posts` |
| Admin phase 2: role templates and overrides, mock 2FA, listing cards, Book for Guest, property-wise calendar, WhatsApp-style chat console, automatic referrals | Implemented on mock data (mock payments, mock OTP shown on screen, chat realtime by polling, attachments as names only) | "Phase 2 additions" in ADMIN_API_CONTRACT.md; TOTP and recovery codes server-side; atomic booking with availability; realtime push for chat; referral reward engine on payment events |
| Co-host and Guest dashboards | Coming soon pages only | TBD |

Nothing that depends on the backend (REST in `api` mode, AI models, WebSocket) has been tested against a real backend yet.

## Upload and storage contract

- Multipart through the API: photos (`photos`, repeated, up to 20 × 15 MB, JPG/PNG), rate card (`file`, image or PDF), NID (`file`, image only).
- The frontend validates count, size and type before sending; the API must validate again (422 per file).
- Responses return file URLs, never bytes. NID images must never be publicly readable and are not returned (`uploaded: true` only); the frontend keeps no copy after the request.
- **TBD:** storage and CDN, image resizing and EXIF stripping, virus scanning, pre-signed direct uploads, HEIC/WebP support, image usage rights for public pages.

## Business rules the backend owns

Admin operations: nobody approves a request they initiated; one approval per person per request; Super Admin-only steps; thresholds fixed when a request is created; payouts ≥ 500 BDT and paid only to the primary host (APR-06); payout holds block payment; damage fund pays up to the property's commission, above that through approval (DMG-01/02); referral self-referral checks (device, phone, payment, NID); permanent one-time attribution; reward exactly once on the first eligible paid booking, held for review when flagged, withdrawal reverses the wallet entry (REF-04); staff bookings for guests never overlap and keep the guest as owner with staff as `createdBy`; booked nights are never blocked, opened or repriced; support writes into a conversation only as "Stayverz Support" while intervention is on; only refund balances are withdrawable; every admin action and every refused attempt audited, never with passwords, tokens or document contents.

Prices, fees, discounts and availability (the frontend only shows them); reservation nights run check-in up to but not including check-out; business dates are `YYYY-MM-DD` in Asia/Dhaka; weeks display Sunday first; Assistant drafts are never sent to guests without the host; authorization for every endpoint (frontend role checks are for navigation only).

## Open decisions (TBD)

Admin two-step sign-in (TOTP enrollment/verify endpoints, 403 `two_factor_required` on every admin endpoint, Super Admin reset) and the split permissions migration are specified in ADMIN_API_CONTRACT.md.

Collected from the documents above: token format, lifetime and refresh model; CSRF if browsers ever call the API; co-host permissions; other roles' APIs; review "needs a fix" status; pagination; storage; AI provider, quotas and moderation; realtime gateway, ticket lifetime, heartbeat; SEO slugs, redirects and cache purge.
