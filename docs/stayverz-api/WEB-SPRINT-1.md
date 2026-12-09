# Web Sprint 1 — admin console on the Stayverz API

The console was built against sample data. From this sprint it is moved to the Stayverz API one area at a
time. `config/live-areas.ts` lists what is live; with `STAYVERZ_API_MODE=api` those areas call the API and,
during development, every other area keeps its sample data (the top bar then shows **Some screens use sample
data**). A production build never shows sample data.

## Live in Sprint 1

| Area | Web files | API |
|---|---|---|
| Sign-in, two-step code at sign-in, sign-out | `features/auth/actions.ts`, `services/stayverz/auth.ts`, `app/[lang]/(auth)/admin-verify` | `POST /v1/auth/login`, `/v1/auth/mfa/verify`, `/v1/auth/logout` |
| Session renewal | `proxy.ts`, `app/session/refresh`, `lib/auth/session-cookies.ts` | `POST /v1/auth/refresh` |
| Who is signed in, menu by permission | `services/stayverz/me.ts`, `config/permission-map.ts` | `GET /v1/me` |
| Turning two-step on (staff) | `services/stayverz/admin.ts`, admin-verify page, `app/session/reauth` | `/v1/me/mfa`, `/totp/setup`, `/totp/confirm`, `/recovery-codes` |
| Dashboard | `app/[lang]/admin/dashboard/page.tsx` | `GET /v1/admin/dashboard` |
| Help on every page, guided tours | `features/help/*`, help button in `components/admin/admin-shell.tsx` | `/v1/help/pages/:key`, `/v1/help/tours`, `/v1/me/tours/:id/progress` |

## How it works

- **Client** (`lib/api/client.ts`): routes under `/v1`, plain JSON, `204` → `null`, errors are problem+json and
  become `ApiError` with the API's code in `apiCode` (e.g. `MFA_CODE_INVALID`). Money arrives in paisa and is
  turned into taka in the adapters (`services/stayverz/parse.ts → taka`).
- **Cookies** (all HttpOnly): `stayverz_session` (access token, ends a minute before the 15-minute token),
  `stayverz_refresh` (one-use refresh token, 30 days), `stayverz_two_step` (5 minutes, a sign-in waiting for
  its code), `stayverz_device` (random browser id for the API's device list).
- **Renewal**: when a protected page opens with no access cookie but a refresh cookie, `proxy.ts` renews before
  rendering. Parallel requests share one renewal; the API's `REFRESH_REUSE_GRACE_SEC` covers the rest.
- **Two-step**: accounts with two-step on are asked for the code right after the password. Staff who must use
  it but have not turned it on are sent to `/admin-verify` to set it up (QR secret → first code → recovery
  codes), then sign in again so the new session carries the two-step mark.
- **Permissions**: `GET /v1/me` returns API codes (`["*"]` for a super admin). `config/permission-map.ts` turns
  them into the console's permissions, which hide menu items and page parts. The API checks every call again.
- **Roles**: staff → `super_admin` (with `*`) or `admin`; others → `host` (has a listing) or `guest`.
- **Help**: the help button (tour mark `admin.nav.help`) opens the current page's help
  (`features/help/page-keys.ts` maps console URLs to API page keys). Help HTML is rebuilt from an allowlist in
  the browser (`safe-html.tsx`), never inserted as raw HTML. The get-started tour starts by itself when the API
  says so; tour marks are on the sidebar links (`config/admin-navigation.ts → tour`).

## Try it

1. Start the API (`stayverz-api`, port 4000) with its seed run.
2. In this folder: `.env.local` with `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` and `STAYVERZ_API_MODE=api`.
3. `npm run dev`, open http://localhost:7272/login and sign in with a staff account from the API seed.

## Next areas

Users and identity checks, listings review, bookings, payments/refunds/payouts, approvals — each moves to the
API in its own sprint and is then added to `config/live-areas.ts`.
