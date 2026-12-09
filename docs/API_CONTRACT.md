# Stayverz API contract (proposed)

Status: **proposal from the frontend team.** None of these endpoints is assumed to exist yet. The backend team may accept, rename or change any of them; the frontend only needs the paths in `lib/api/endpoints.ts` and the shapes in `types/` to be updated to match. Items marked **TBD** are open decisions.

- Base URL: `NEXT_PUBLIC_API_BASE_URL` (origin only, e.g. `https://api.styverze.com`). Every path below starts with `/api/v1` (`config/api.ts`).
- Format: JSON, UTF-8. File uploads use `multipart/form-data`.
- Every response is validated at runtime by the frontend (`services/http/*schema*.ts`), so a drift from this contract fails loudly instead of rendering wrong data.
- Business dates are `YYYY-MM-DD` and months `YYYY-MM`, in the Asia/Dhaka business day. Money is whole BDT (integer, no decimals).

## 1. Conventions

### Response envelope

Success (any 2xx):

```json
{ "success": true, "data": {}, "message": "Request successful" }
```

Error (4xx/5xx):

```json
{
  "success": false,
  "data": null,
  "message": "Validation failed",
  "errors": [{ "field": "email", "message": "Invalid email" }]
}
```

```ts
interface ApiFieldError { field: string | null; message: string } // null = whole request
type ApiResponse<T> =
  | { success: true; data: T; message: string }
  | { success: false; data: null; message: string; errors: ApiFieldError[] };
```

Types: `types/api/index.ts`. Endpoints with nothing to return send `data: null`.

### Status codes and how the frontend handles them

| Status | Meaning | Frontend behaviour |
|---|---|---|
| 200 / 201 | OK / created | Uses `data`. |
| 400 / 422 | Validation failed | Shows `message`; maps `errors[].field` onto form fields. |
| 401 | No session or session expired | Tries `POST /auth/refresh` once, then sends the user to sign in. |
| 403 | Signed in but not allowed | Shows "You don't have access to do that." |
| 404 | Not found | Shows the not-found screen (or treats the item as missing). |
| 409 | Conflict (e.g. dates taken meanwhile) | Asks the user to refresh. |
| 429 | Rate limited | Asks the user to wait. |
| 500+ | Server error | Generic retry message; `message` is shown if present, so keep it user-safe. |

`message` must always be safe to show to an end user (no stack traces or SQL).

## 2. Authentication and sessions

### Flow

1. The browser posts the sign-in form to the Next.js server (a server action). The browser never calls the API directly for auth.
2. Next.js calls `POST /auth/login`. The API returns `{ token, user }`.
3. Next.js stores `token` in its own **HttpOnly, Secure (production), SameSite=Lax** cookie `stayverz_session` (7 days) and redirects by `user.role`. Tokens and passwords are never stored in `localStorage` or exposed to browser JavaScript.
4. Every server-side API call sends `Authorization: Bearer <token>`.
5. On a 401, Next.js calls `POST /auth/refresh` once with the current token. Success replaces the cookie; failure clears it and shows sign-in.
6. Sign-out calls `POST /auth/logout`, then clears the cookie whatever the result.

Session expectations:
- The token is opaque to the frontend (JWT or random session id: **TBD**, backend's choice).
- Token lifetime and whether refresh needs a separate refresh token: **TBD**. The frontend works with a single rotating token; if a separate refresh token is chosen, add it to `AuthSession` and the frontend will keep it in a second HttpOnly cookie.
- Whether the API sets cookies itself on a shared parent domain instead of returning `token`: **TBD**. CSRF: not needed while only the Next.js server calls the API with a bearer token; required (**TBD** mechanism) if the browser ever calls the API with cookies.
- **The backend is the security boundary.** Role checks in the frontend (proxy and layouts) only decide which screens to show. Every endpoint must check the session and role itself.

### Roles

`host`, `co_host`, `guest`, `admin`, `super_admin` (`types/auth/index.ts`).

| Role | Frontend home | Permissions (proposed) |
|---|---|---|
| host | `/host/dashboard` | Own listings, calendar, reservations, messages, earnings, account. |
| co_host | `/co-host/dashboard` | Listings they are invited to; scope per invite **TBD**. |
| guest | `/guest/dashboard` | Own trips, bookings and messages. **TBD** |
| admin | `/admin/dashboard` | Review listings, hosts, bookings. **TBD** |
| super_admin | `/super-admin/dashboard` | Everything, including admins and platform settings. **TBD** |

Only the host dashboard is built. The others show a "Coming soon" page, so only the auth endpoints apply to them for now.

### DTOs

```ts
interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null; // absolute URL
  role: "host" | "co_host" | "guest" | "admin" | "super_admin";
}
interface LoginRequest { email: string; password: string }
interface AuthSession { token: string; user: SessionUser } // login and refresh response
```

### Endpoints

#### POST /api/v1/auth/login
- Purpose: sign in with email and password.
- Auth: none. Role: any.
- Body: `LoginRequest`.
- Validation: `email` a valid address (the frontend lower-cases and trims it); `password` non-empty. Rate-limit by IP and email (429).
- 200: `AuthSession`.
- 401: wrong email or password; use one message for both ("That email and password don't match.") so accounts cannot be discovered. 422: malformed body. 403: account suspended (**TBD** message).

#### POST /api/v1/auth/logout
- Purpose: end the session on the server.
- Auth: bearer. Role: any.
- Body: none. 200: `data: null`. 401 is fine (already signed out).

#### GET /api/v1/auth/me
- Purpose: the current user; called on every protected page load.
- Auth: bearer. Role: any.
- 200: `SessionUser`. 401: session invalid or expired.

#### POST /api/v1/auth/refresh
- Purpose: exchange the current (possibly expired but still refreshable) token for a fresh one.
- Auth: bearer (the current token). Role: any.
- Body: none (see TBD on refresh tokens).
- 200: `AuthSession` with a new token. 401: cannot be refreshed; the user must sign in again.

## 3. Host endpoints

All require a bearer token and role `host` (later also `co_host` for listings they co-host: **TBD**). 403 for any other role. Shapes are in `types/` and mirrored by validators in `services/http/`.

#### GET /api/v1/host/dashboard
- Purpose: the Today screen (handoff 02.1 / 02.2).
- 200: `TodayView` (`types/dashboard.ts`): `{ title, summary, assistant, sections }`, where each section is either `rows` (check-ins, check-outs, requests…) or `stats`.

#### GET /api/v1/host/calendar
- Purpose: one listing's month grid (handoff 03.1), the platform's main feature.
- Query: `listing` (optional listing id; default the host's main listing), `month` (optional `YYYY-MM`; default the current business month).
- 200: `CalendarMonthView` (`types/calendar.ts`):

```ts
interface CalendarMonthView {
  listingId: string;
  listingShortTitle: string;
  month: string;        // YYYY-MM
  today: string;        // YYYY-MM-DD, business day in Asia/Dhaka
  assistant: AssistantSuggestion | null;
  cells: {
    date: string;       // YYYY-MM-DD, every night of the month
    state: "past" | "open" | "booked" | "blocked" | "imported";
    label: string | null;          // guest first name, "Blocked" or import source
    price: number | null;          // nightly BDT for open nights
    reservationHref: string | null;
  }[];
  sync: { text: string; link: { label: string; href: string } } | null;
}
```

- Calendar rules the backend owns: a reservation occupies its check-in night up to but **not including** the check-out date (check-out day is bookable). Weeks are drawn Sunday first; that is a display choice, not data. Nightly prices come from **API-driven price categories** (e.g. weeknight, weekend; weekend weekdays are configured per listing). The frontend never computes a price; it shows `price`.
- Editing nights (block, open, price) goes through `POST /host/forms/calendar.nights:<listing>:<start>:<end>` (section 5).
- 404: unknown listing. 422: bad `month`.

#### GET /api/v1/host/listings
- Purpose: the Listings screen (handoff 04).
- Query: forwarded screen filters, e.g. `tab`.
- 200: `PageView` (see section 5).

#### POST /api/v1/host/listings
- Purpose: publish an approved listing draft as a live listing (Add a place, S8 → S9).
- Body: `{ draftId: string }`.
- Validation: the draft belongs to the host and has status `approved`, otherwise 409.
- 200: `ListingStatus` with `status: "live"`.

#### GET /api/v1/host/reservations
- Purpose: the Reservations screen (handoff 05).
- Query: forwarded screen filters, e.g. `tab=upcoming|completed|cancelled`.
- 200: `PageView`.
- Reservation rules: dates as `YYYY-MM-DD`; check-out date is not an occupied night; amounts in whole BDT; guest contact details only after a booking is confirmed (**TBD** exact policy).

#### GET /api/v1/host/messages
- Purpose: inbox and the open conversation (handoff 06.1).
- Query: `thread` (optional thread id).
- 200: `InboxView` (`types/messages.ts`).
- Related: `POST /api/v1/host/messages/:threadId` with `{ text }` (1–2000 chars) returns the sent `ChatMessage`.

#### GET /api/v1/host/earnings
- Purpose: the Earnings screen (handoff 07).
- 200: `PageView`.

#### GET /api/v1/host/account
- Purpose: the Account screen (handoff 08.1).
- 200: `PageView`.

### Other host endpoints already used by the frontend

| Method | Path | Body / query | 200 `data` |
|---|---|---|---|
| GET | `/host/notifications` | – | `HostNotification[]` (`types/notification.ts`) |
| POST | `/host/notifications/read` | – | `null` |
| GET | `/host/assistant/suggestions` | – | `AssistantSuggestion[]` |
| POST | `/host/assistant/messages` | `{ message }` | `AssistantReply` (`types/assistant.ts`) |
| GET | `/host/pages` | `path=<path under /host>` plus screen query | `PageView` (deeper screens, e.g. `listings/<id>/pricing`) |
| POST | `/host/forms/:formId` | `{ intent, values }` | `{ message, redirectTo }` |

## 4. Add a place: listing draft lifecycle

```
POST /host/listings/draft          → draft (status "draft", step "place")
PATCH /host/listings/draft/:id     → saves values; step moves forward when a step is complete
POST /host/listings/:id/submit     → status "in_review"
(team review)                      → status "approved", or back to "draft" with a fix note (TBD)
POST /host/listings { draftId }    → status "live"
GET /host/listings/:id/status      → status page at any point after submit
```

`status`: `draft | in_review | approved | live`. `step`: `place | amenities | photos | pricing | verify | review` (the furthest step reached). A host has at most one unfinished listing (not `live`); creating returns it instead of a second one.

Main shapes (`types/onboarding.ts`):

```ts
interface DraftValues {
  kind: "home" | "hotel";
  placeType: string; area: string; building: string;
  counters: { name: string; value: number }[];      // guests, bedrooms, beds, baths
  hotel: HotelDetails; roomTypes: RoomType[];       // hotel path only
  amenities: string[]; generatorCover: string | null; customAmenities: string[];
  toggles: { name: string; value: boolean }[];     // safety disclosures
  title: string; description: string;
  prices: { id: string; price: number }[];         // id = backend price category
  discounts: { id: string; enabled: boolean }[];
  hostingAs: "person" | "business";
}
interface ListingDraft {
  id: string; status: DraftStatus; step: OnboardingStep; filledByAssistant: boolean;
  values: DraftValues;
  // plus the options each step offers (home types, amenity groups, price categories,
  // fee rates, discounts, documents, review defaults…), all backend-driven
}
interface ListingStatus {
  draftId: string; status: DraftStatus; title: string; summary: string; hostFirstName: string;
  liveText: string; timeline: { title; meta; state: "done" | "now" | "next" }[];
  whileYouWait: { icon; title; text; action; href }[]; fixNote: { title; text };
  welcomeVideo: { src: string | null; captionsSrc: string | null; duration: string };
}
```

Pricing is API-driven: categories, host fee rate, guest fee rate, discount rules and the market range all come in the draft. The frontend shows an estimate from them; the backend's numbers are final.

#### GET /api/v1/host/listings/draft
- Purpose: the host's unfinished listing (draft or in review), to resume it.
- 200: `ListingDraft`. 404: none (the frontend then creates one).

#### POST /api/v1/host/listings/draft
- Purpose: start a new listing draft, pre-filled where the backend can.
- Body: none. 201/200: `ListingDraft`. 409 if an unfinished one exists (or return it: **TBD**).

#### PATCH /api/v1/host/listings/draft/:id
- Purpose: save the draft (Next, Back and Save and exit all save).
- Body: `{ step: OnboardingStep; values: DraftValues }`; `step` is the furthest step reached.
- Validation (the frontend checks the same rules first, `lib/onboarding/validate.ts`): area and building required; counters within their ranges; hotel name and at least one room type on the hotel path; generator cover answered when a generator is ticked; every photo room has a photo; title 1–60 chars; description 1–1000 chars; every price category > 0; ID documents uploaded. Strings at most 2000 chars, lists at most 100 items. 422 with `errors[].field` using these keys: `area`, `building`, `placeType`, counter names, `hotelName`, `roomTypes`, `generatorCover`, `photos`, `title`, `description`, price category ids, `documents`.
- 200: `ListingDraft`. 404: not the host's draft. 409: draft no longer editable.

#### POST /api/v1/host/listings/:id/submit
- Purpose: send the listing for review (S6).
- Body: `{ values: DraftValues }`. Validation: every step complete, as above.
- 200: `ListingStatus` with `status: "in_review"`.

#### GET /api/v1/host/listings/:id/status
- Purpose: review status page (S7), welcome (S8) and live (S9).
- 200: `ListingStatus`. 404: unknown, or still a draft.

#### Draft helpers

| Method | Path | Body / query | 200 `data` |
|---|---|---|---|
| GET | `/host/listings/draft/:id` | – | `ListingDraft` |
| POST | `/host/listings/draft/:id/photos` | multipart `photos` | `PhotoRoom[]` (photos sorted into rooms) |
| PUT | `/host/listings/draft/:id/documents/:documentId` | multipart `file` | `IdDocument` |
| POST | `/host/listings/draft/:id/rate-card` | multipart `file` | `{ text }` |
| GET | `/host/listings/draft/:id/titles` | `page` | `{ titles: string[] }` |
| POST | `/host/listings/draft/:id/description` | `{ mode: "write"\|"shorter"\|"warmer", attempt }` | `{ text }` |
| POST | `/host/listings/draft/:id/transcribe` | `{ field: "title"\|"description" }` (audio upload **TBD**) | `{ text }` |
| GET | `/host/onboarding/start` | – | `OnboardingStart` (S00 estimate, images, trust points) |
| GET / POST | `/host/onboarding/assistant` | `step` / `{ step, message }` | `OnboardingAssistant` / `{ text }` |
| POST | `/host/app-link` | – | `{ text }` (SMS with the app link) |

### File upload contract

- `multipart/form-data`; photos in field `photos` (repeated), single files in `file`.
- Up to 20 files per request, 15 MB each. Photos: JPG or PNG (HEIC/WebP **TBD**). Rate card: image or PDF. ID documents: image only.
- The frontend checks these limits before sending; the API must enforce them too (422 per file, `field: "photos"`).
- Responses return file URLs (`src`), never the file bytes. Storage, CDN, resizing, EXIF stripping and virus scanning: **TBD**.
- **ID documents** must never be publicly readable; return no `src` for them, only `uploaded: true`. The frontend does not keep them after the request.
- Direct-to-storage uploads (pre-signed URLs) instead of multipart through the API: **TBD**.

## 5. Screen descriptions (`PageView`)

Listings, Reservations, Earnings, Account and their sub-screens share one layout, so the backend returns a description (`types/page.ts`): `back`, `eyebrow`, `title`, `subtitle`, `headerAction`, `assistant`, `blocks[]` and an optional `form`. Block kinds: `segments`, `stats`, `rows`, `money`, `options`, `fields`, `chips`, `banner`, `quote`, `linkbar`, `ratings`, `photos`, `matrix`, `profile`, `review`, `actions`. Forms and dialogs post to `POST /host/forms/:formId` with `{ intent, values }` and receive `{ message, redirectTo }`. Form ids used today are in `services/mock/pages.ts` (e.g. `listing.pricing`, `reservation.request`, `reservation.decline`, `calendar.nights:<listing>:<start>:<end>`, `account.notifications`). Whether these screens later move to plain resource DTOs is **TBD**; the frontend can adopt either.

## 6. Mock and real API switching

The app runs without a backend today. One server-side switch selects the mode:

```
STAYVERZ_API_MODE=mock   # sample data (mocks/) + demo sign-in
STAYVERZ_API_MODE=api    # real API at NEXT_PUBLIC_API_BASE_URL
```

- Default: `mock` in development, `api` in production. Production builds never allow demo sign-in: `mock` there disables sign-in and the demo password is ignored.
- `NEXT_PUBLIC_API_BASE_URL` is the only public variable and holds no secret. API calls happen on the Next.js server.
- Demo accounts (mock only): `host@login.com`, `co-host@login.com`, `guest@login.com`, `admin@login.com`, `superadmin@login.com`, sharing `STAYVERZ_DEMO_PASSWORD` (dev default `stayverz-demo`).

To go live with the backend:
1. Implement the endpoints above (or agree changes and update `lib/api/endpoints.ts` and `types/`).
2. Set `NEXT_PUBLIC_API_BASE_URL` and `STAYVERZ_API_MODE=api`.
3. Run the app; any shape mismatch fails in the `services/http` validators with a clear error.

Request path in the frontend (one per feature):

```
UI component → hook (hooks/) → server action (features/*/actions.ts) ┐
Server Component / route handler ───────────────────────────────────┴→ lib/api/<feature>.ts
  → services (mock | http, chosen by STAYVERZ_API_MODE) → lib/api/client.ts → Node.js API
```

Code map: `lib/api/<feature>.ts` (typed functions: auth, user, dashboard, calendar, listing, reservation, message, earning, account, review, notification, upload, ai, realtime, seo, screen) · `lib/api/client.ts` (the only HTTP code) · `lib/api/endpoints.ts` · `services/contracts.ts` (interfaces) · `services/http/` (real, with runtime validators) · `services/mock/` (sample) · `types/api/`, `types/auth/`, `types/ai/`, `types/seo/` and `types/*.ts` (DTOs) · `config/env.ts`, `config/api.ts`, `config/session.ts`.

## 7. AI, realtime and public SEO endpoints

Details: [AI_API_CONTRACT.md](AI_API_CONTRACT.md), [WEBSOCKET_CONTRACT.md](WEBSOCKET_CONTRACT.md), [SEO_ARCHITECTURE.md](SEO_ARCHITECTURE.md). Platform config, languages, translations and theme: [I18N_ARCHITECTURE.md](I18N_ARCHITECTURE.md), [THEME_ARCHITECTURE.md](THEME_ARCHITECTURE.md); future admin features: [ADMIN_CAPABILITIES.md](ADMIN_CAPABILITIES.md).

| Method | Path | Auth / role | Body / query | 200 |
|---|---|---|---|---|
| POST | `/ai/stream` | bearer, host | `AiStreamRequest` | `text/event-stream` of `AiStreamEvent` |
| POST | `/realtime/ticket` | bearer, host | – | `{ url, ticket, expiresAt }` |
| GET | `/public/seo/districts` | none | – | `SeoDistrict[]` |
| GET | `/public/seo/locations/:district[/:area]` | none | – | `SeoLocationPage` (404 if unknown) |
| GET | `/public/seo/categories` | none | – | `SeoCategory[]` |
| GET | `/public/seo/categories/:category` | none | – | `SeoCategoryPage` (404 if unknown) |
| GET | `/public/seo/listings/:slug` | none | – | `SeoListing` (404 if unknown or not live) |
| GET | `/public/seo/sitemap/:segment` | none | `segment` = `locations\|categories\|listings` | `SeoSitemapEntry[]` |
| GET | `/public/platform/config` | none | – | `PlatformConfig` |
| GET | `/public/i18n/:code` | none | – | `RemoteDictionary` |
| GET / PUT | `/me/preferences/language` | bearer | `LanguagePreference` | `LanguagePreference` / 204 |

Every request sends `Accept-Language` with the visitor's language; the backend should localize its own texts (errors, screen descriptions, notifications) and fall back to English. Public SEO endpoints also take `?locale=` and return content in that language, with `locales` listing the languages the item exists in; an item without content in the requested language returns 404.

Public endpoints must return only live, public data (no host contact details, no exact address unless approved) and should send `Cache-Control` suitable for CDN caching.

## 8. Open decisions (TBD)

- Token format, lifetime, refresh-token model, cookie domain, CSRF if the browser calls the API.
- Co-host permission scopes; guest, admin and super-admin endpoints.
- Review outcome "needs a fix": status name and how the fix note reaches the host.
- File storage, accepted photo formats, pre-signed uploads, voice upload for transcription.
- Pagination for listings, reservations, messages and notifications (proposed: `page`, `pageSize`, `total`).
- Whether section screens stay as `PageView` or become resource DTOs.
- Listing editing outside Add a place (`PATCH /host/listings/:id`) once the edit screens move off `/host/forms`.
- Realtime ticket vs cookie auth for the WebSocket; AI rate limits and quotas per host.
