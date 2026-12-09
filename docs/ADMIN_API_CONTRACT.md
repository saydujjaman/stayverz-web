# Admin API contract (PROPOSED)

> **Superseded** by the backend handoff package in
> [docs/backend/admin/](backend/admin/README.md), which is generated from the
> code and covers every endpoint in full. This file is kept for history.

The Admin and Super Admin console (`/admin/*`) talks to the backend only through
`services/http/admin.ts`, which implements the `AdminService` interface in
`services/admin-contract.ts`. Paths are built in `lib/api/endpoints.ts`
(`endpoints.admin.*`, `endpoints.blog.*`, `endpoints.adminLanguages.*`).
Types are in `types/admin.ts`.

Nothing here is implemented on the backend yet. With `STAYVERZ_API_MODE=mock`
the console runs on `services/mock/admin.ts`: an in-memory store that resets
when the server restarts. The console shows a **Mock data** badge in that mode.
Mock changes are not real backend operations and never leave the server
process.

## Ground rules

1. **The backend enforces every permission.** The frontend hides screens and
   buttons with the permissions in `config/admin-permissions.ts` and server
   actions check them again, but that is a convenience, not security. Every
   endpoint below must check the caller's permissions from the session token
   and answer `403` when one is missing.
2. **Actor from the token.** The backend takes the acting staff member from the
   token, never from the request body.
3. **Reason field.** Every mutating request (`POST`, `PUT`, `PATCH`, `DELETE`)
   carries `"reason": string` in its JSON body (empty when the action does not
   need one). Actions that need a sensitive permission (see
   `SENSITIVE_PERMISSIONS`) must have a reason of at least 5 characters, or the
   backend answers `400` with `fieldErrors.reason`.
4. **Audit log.** Every mutation writes one `AuditEntry`: actor, action,
   target type, id and label, previous and new values (`changes`), timestamp,
   reason, `sensitive`, and `onBehalfOf` when staff acted on a host's
   resource. The audit log is append-only; no endpoint edits or deletes it.
5. **On a host's behalf.** When staff create or edit a host's listing,
   availability or reservation, the host stays the owner (`hostId` never
   changes). The backend records the staff member in `lastEditedBy` and in the
   audit entry's `actor`, with `onBehalfOf` set to the host.
6. **No plaintext passwords.** No endpoint returns, accepts or logs a
   password. Account creation and resets send a one-time link by email; the
   person sets the password.
7. **Sensitive reads are logged.** Identity documents (NID) and private
   conversation bodies are only returned by the `POST …/access` endpoints,
   which need a reason and write a sensitive audit entry. Document URLs are
   short-lived signed URLs (`security.documentLinkMinutes`).
8. **Super Admin only.** `settings.critical` (security settings, theme,
   languages) and `admins.manage` can never be granted to an Admin. The
   backend refuses to grant them through `/admin/accounts/*/permissions`.
9. **Errors** use the shared envelope in `docs/API_CONTRACT.md`
   (`code`, `message`, `fieldErrors`). Lists return `Page<T>`:
   `{ items, total, page, pageSize }`.

## List queries

List endpoints accept the same query string (`ListQuery`): `q`, `status`,
`role`, `type`, `hostId`, `guestId`, `listingId`, `from`, `to` (YYYY-MM-DD,
Asia/Dhaka), `sort`, `dir` (`asc` | `desc`), `page`, `pageSize` (10, 20 or 50).
Each endpoint ignores the filters it does not support.

## Endpoints

All paths start with `/api/v1`. Permission is the one the backend must check.

### Session and overview

| Method | Path | Permission | Returns |
| --- | --- | --- | --- |
| GET | `/admin/me` | staff role | `AdminProfile` (role and effective permissions) |
| GET | `/admin/overview` | `dashboard.view` | `AdminOverview` |

### Users, hosts and co-hosts

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/users` | `users.view` | `Page<AdminUser>`; `role` filter |
| GET | `/admin/users/:id` | `users.view` | `AdminUserDetail`; documents without URLs |
| POST | `/admin/users` | `users.manage` | `UserInput`; creates host or co-host and emails an invite |
| PATCH | `/admin/users/:id` | `users.manage` | `UserPatch` |
| PUT | `/admin/users/:id/status` | `users.manage` | `{ status: active \| blocked \| suspended }` |
| PUT | `/admin/users/:id/verification` | `users.verify` | `{ status: verified \| rejected \| unverified }` |
| POST | `/admin/users/:id/documents/access` | `users.documents` | reason required; returns `DocumentAccess` with signed URLs; sensitive audit |
| POST | `/admin/users/:id/password-reset` | `users.password_reset` | reason required; emails a reset link; returns `{ sentTo }` (masked) |
| PUT | `/admin/hosts/:hostId/co-hosts/:coHostId` | `users.manage` | `{ scope: full \| calendar \| messages }` |
| DELETE | `/admin/hosts/:hostId/co-hosts/:coHostId` | `users.manage` | removes access |

### Listings and availability

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/listings` | `listings.view` | `Page<AdminListing>`; `status`, `hostId` |
| GET | `/admin/listings/:id` | `listings.view` | `AdminListing` |
| POST | `/admin/listings` | `listings.manage` | `ListingInput & { hostId }`; host stays owner |
| PUT | `/admin/listings/:id` | `listings.manage` | `ListingInput`; reason required when editing on a host's behalf |
| PUT | `/admin/listings/:id/status` | `listings.moderate` | `{ status: approved \| rejected \| suspended \| pending }` |
| PUT | `/admin/listings/:id/visibility` | `listings.manage` | `{ visibility: listed \| unlisted }` |
| GET | `/admin/listings/:id/availability?month=YYYY-MM` | `listings.view` | `ListingAvailability` |
| PUT | `/admin/listings/:id/availability` | `listings.manage` | `{ dates: string[], blocked }` or `{ from, to, blocked }`; booked nights are left unchanged |

### Reservations

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/reservations` | `reservations.view` | `status` also accepts `upcoming` and `cancelled` (includes declined) |
| GET | `/admin/reservations/:id` | `reservations.view` | `AdminReservation` |
| PUT | `/admin/reservations/:id/status` | `reservations.manage` | `{ status }`; refunds follow the cancellation policy |

### Finance

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/finance/overview` | `finance.view` | `FinanceOverview` |
| GET | `/admin/finance/transactions` | `finance.view` | `Page<Transaction>` |
| GET | `/admin/finance/transactions/:id` | `finance.view` | `Transaction` |
| GET | `/admin/finance/payouts` | `finance.view` | `Page<Payout>` |
| PUT | `/admin/finance/payouts/:id/status` | `finance.manage` | `{ status: processing \| paid \| failed }`; reason required |
| GET | `/admin/finance/refunds` | `finance.view` | `Page<Refund>` |
| POST | `/admin/finance/refunds/:id/decision` | `finance.manage` | `{ decision: approved \| rejected }`; reason required |
| PUT | `/admin/finance/commission` | `finance.commission` | `CommissionSettings`; applies to new bookings only |
| GET | `/admin/finance/export/:report` | `finance.view` | `report`: transactions, payouts, refunds; returns `{ csv }`; same filters as the list |

The backend owns money movement. Marking a payout paid records it; it does not
move money. CSV cells starting with `= + - @` must be escaped.

### Coupons and offers

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/coupons` | `coupons.manage` | `Page<Coupon>` |
| GET | `/admin/coupons/:id` | `coupons.manage` | `Coupon` |
| GET | `/admin/coupons/:id/usage` | `coupons.manage` | `CouponUsage[]` |
| GET | `/admin/coupons/code-availability?code=` | `coupons.manage` | `{ available }` |
| POST | `/admin/coupons` | `coupons.manage` | `CouponInput`; codes are unique, case-insensitive |
| PUT | `/admin/coupons/:id` | `coupons.manage` | `CouponInput` |
| PUT | `/admin/coupons/:id/active` | `coupons.manage` | `{ active }` |
| DELETE | `/admin/coupons/:id` | `coupons.manage` | usage history is kept |
| GET/POST | `/admin/offers` | `coupons.manage` | `Offer` / `OfferInput` |
| GET/PUT/DELETE | `/admin/offers/:id` | `coupons.manage` | |
| PUT | `/admin/offers/:id/enabled` | `coupons.manage` | `{ enabled }` |

The backend validates coupons at checkout (dates, limits, per-user limit,
first booking, restrictions, `coupons.maxDiscountRate`); the console only
manages them.

### Blog

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/blog/posts` | `blog.manage` | `Page<BlogPost>`; `status`, `type` (locale), `role` (category) |
| GET | `/admin/blog/posts/:id` | `blog.manage` | `BlogPost` |
| POST | `/admin/blog/posts` | `blog.manage` | `BlogPostInput`; always created as draft |
| PUT | `/admin/blog/posts/:id` | `blog.manage` | `BlogPostInput` |
| PUT | `/admin/blog/posts/:id/status` | `blog.manage` | `{ status: draft \| published \| scheduled, publishAt }` |
| DELETE | `/admin/blog/posts/:id` | `blog.manage` | |
| GET | `/admin/blog/slug-availability?slug=&locale=&excludeId=` | `blog.manage` | `{ available }`; slugs are unique per locale |
| GET | `/admin/blog/taxonomy` | `blog.manage` | `BlogTaxonomy` |
| PUT | `/admin/blog/taxonomy/categories/:id` | `blog.manage` | `id` = `new` to create |
| PUT | `/admin/blog/taxonomy/authors/:id` | `blog.manage` | `id` = `new` to create |
| GET | `/public/blog/posts?locale=en\|bn` | public | `PublicBlogPost[]`, published and due only |
| GET | `/public/blog/posts/:slug?locale=en\|bn` | public | `PublicBlogPost` or `404` |

Rules: `locale` is only `en` or `bn`. Public endpoints never return drafts or
scheduled articles before `publishAt`. Article bodies are stored as the safe
Markdown subset in `lib/blog/markdown.ts`; the backend must not accept HTML.
After a publish, unpublish or delete, the backend should call the frontend
revalidation hook for the `public-blog` tag (see `docs/SEO_ARCHITECTURE.md`).

### Support and conversations

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/support/tickets` | `support.view` | `Page<SupportTicket>`; `role` = assignee id or `unassigned` |
| GET | `/admin/support/tickets/:id` | `support.view` | `SupportTicketDetail` with messages and internal notes |
| POST | `/admin/support/tickets/:id/messages` | `support.manage` | `{ body }`; sent as Stayverz Support |
| POST | `/admin/support/tickets/:id/notes` | `support.manage` | `{ body }`; staff only, never shown to the requester |
| PATCH | `/admin/support/tickets/:id` | `support.manage` | `{ status?, priority?, assigneeId? }` |
| GET | `/admin/support/conversations` | `support.view` | summaries only, no message bodies |
| POST | `/admin/support/conversations/:id/access` | `chat.private` | reason required; returns `ConversationAccess`; sensitive audit |
| POST | `/admin/support/conversations/:id/messages` | `chat.private` | `{ body }`; reason required |

### Settings, theme and languages

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/settings` | `settings.view` | `PlatformSettings` |
| PUT | `/admin/settings/:section` | see notes | `{ values }`; `security` needs `settings.critical`, `commission` needs `finance.commission`, others `settings.manage` |
| GET/PUT | `/admin/settings/theme` | `settings.view` / `settings.critical` | `ThemeSettings` |
| GET | `/admin/languages` | `settings.view` | `AdminLanguageRow[]` |
| PUT | `/admin/languages/:code/status` | `settings.critical` | `{ enabled }`; the default language can't be disabled |
| PUT | `/admin/languages/default` | `settings.critical` | `{ code }` |
| GET | `/admin/languages/:code/missing` | `settings.view` | keys without a translation |
| PATCH | `/admin/languages/:code/dictionary` | `settings.manage` | `{ key, text }`; `{placeholders}` must match English |

Public SEO stays limited to `en` and `bn`. Languages added here are only for
signed-in screens: `publicSeo` is always `false` for them, and they never get
public routes, hreflang entries or sitemap entries.

### Admin accounts and audit

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/accounts` | `admins.manage` | `AdminAccount[]` |
| POST | `/admin/accounts` | `admins.manage` | `AdminAccountInput`; emails an invite; Super Admin only permissions refused |
| PUT | `/admin/accounts/:id/permissions` | `admins.manage` | `{ permissions }`; can't target a Super Admin or yourself |
| PUT | `/admin/accounts/:id/status` | `admins.manage` | `{ status: active \| disabled }`; disabling ends the person's sessions |
| DELETE | `/admin/accounts/:id/two-factor` | `users.two_factor_reset` (Super Admin only) | Removes the admin's authenticator and ends their verified sessions; never on yourself; audited `admin.two_factor_reset` |
| GET | `/admin/me/two-factor` | staff session (no 2FA needed) | `TwoFactorStatus { required, enrolled, verified, lockedUntil }` for this session. `required` = Settings → Security `requireTwoFactor` or the admin enrolled |
| POST | `/admin/me/two-factor/enrollment` | staff session | Idempotent while pending: returns `{ secret, otpauthUri }` (RFC 6238, SHA-1, 6 digits, 30 s); 422 if already enrolled |
| POST | `/admin/me/two-factor/verify` | staff session | `{ code }`; accepts ±1 step; on success marks the session verified (and completes a pending enrollment, audited `admin.two_factor_enabled`); wrong code 422 audited `admin.two_factor_failed`; 5 wrong codes lock for 15 min (429) |

**Two-step sign-in (ADM-14).** When `required` and the session is not
verified, every other `/admin/*` endpoint must answer 403 `two_factor_required`.
The frontend sends staff to `/admin-verify` first, but that is not the guard.
Recovery codes are not in this contract yet; a lost device is handled by a
Super Admin reset.

**Per-action permissions and role templates.** Export, delete and publish
are separate permissions: `finance.export` (`/admin/finance/export/*`),
`reports.export` (report CSVs), `coupons.delete` (DELETE coupon/offer),
`blog.publish` (`PUT /admin/blog/posts/:id/status`), `blog.delete`. Accounts
that held `finance.view`, `reports.view`, `coupons.manage` or `blog.manage`
before the split must be migrated to also hold the new ones
(`SPLIT_PERMISSIONS` in `config/admin-permissions.ts`). Role templates
(`config/admin-role-templates.ts`: operations, support, trust & safety,
finance, content) only pre-fill the editor; the backend stores and checks the
permission list, not a template name.
| GET | `/admin/audit` | `audit.view` | `Page<AuditEntry>`; `type` = target type, `status` = `sensitive` or an actor id, `hostId` matches the target or `onBehalfOf` |

## Additions (master spec)

### Co-hosts created from a host, and bulk actions

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| POST | `/admin/hosts/:hostId/co-hosts` | `users.manage` | `{ name, email, phone, city, scope }`; creates the co-host (invite email, no password) and links it; audit `onBehalfOf` the host |
| POST | `/admin/users/bulk/verification` | `users.verify` | `{ ids (≤100), status }`; reason required; returns `BulkResult[]` |
| POST | `/admin/listings/bulk/status` | `listings.moderate` | `{ ids (≤100), status: approved \| rejected \| suspended }`; reason required except approve; returns `BulkResult[]` |

Bulk endpoints validate **each record on its own** and never fail the whole
request because one record is invalid. Each result is
`{ id, label, ok, error }`, where `error` is one of `not_found`, `already`,
`wrong_status`, `no_photos`, `short_description`, `price_out_of_range`,
`no_documents`, `not_host`. Every applied record gets its own audit entry.
Listing approval needs the listing-setup minimum photos, a description of at
least 50 characters and a nightly price inside the configured range. Allowed
moves: approve from pending, rejected or suspended; reject from pending;
suspend from approved.

### Listing setup (drives the Host Journey)

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/listing-config` | `settings.view` | `ListingConfig` |
| PUT | `/admin/listing-config` | `settings.manage` | `ListingConfigInput`; the whole document; errors keyed by path (`amenityGroups.0.options.2.label`) |

The backend builds every **new** listing draft's options from this config
(`ListingDraft.place.homeTypes` and `counters`, `hotel.propertyTypes`,
`amenities.groups`, `photos.titleMax` and `descriptionMax`, `pricing.minPrice`,
`maxPrice` and `discounts`, review house rules), and validates host
submissions against it. Drafts already started keep their options. Option
`value`s are stable keys: renaming a label never changes saved listings.
Disabled options stay readable on existing listings. Custom fields
(`customFields`) are returned with the draft for the step they belong to and
their answers are stored with the listing.

**Host Journey wiring (done in mock mode).** Both mock adapters read one
store (`services/mock/listing-config-store.ts`). `lib/listing-config/apply.ts`
is the shared definition layer: `applyListingConfig(draft, config)` builds every
option list and limit for a draft each time it is returned (so admin changes
show without code changes), `defaultValuesFrom` seeds new drafts, and
`configProblem` refuses a **newly chosen** option that is disabled or unknown
(422, field error `unavailable`). Values a draft already holds stay listed and
selectable, and saved values are never rewritten. Admin custom fields render on
their step (`features/onboarding/components/custom-fields.tsx`) and answers are
stored in `DraftValues.custom` (`{ id, value }[]`, values as strings);
`ListingDraft.customFields` carries the definitions. Required custom fields are
validated per step in `lib/onboarding/validate.ts`.

Backend: return `customFields` with each draft and accept `values.custom`;
apply the same rules server-side. Cache: the public `GET /v1/listing-config`
(for the Host Journey) should carry an ETag/version; the admin PUT bumps the
version and purges the `listing-config` cache tag so new drafts pick it up.
Labels are English in this phase; a `labelBn` per option is the planned
extension for Bangla labels.

### Chat moderation

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| PUT | `/admin/support/conversations/:id/status` | `support.manage` | `{ status: active \| flagged \| archived }`; reason required to flag or clear |
| PUT | `/admin/support/conversations/:id/messages/:messageId/visibility` | `chat.private` | `{ hidden }`; reason required; sensitive audit |

`ConversationSummary.flags` lists policy reasons (`contact_info`,
`off_platform_payment`, `abusive_language`, `reported`) without message text,
so the moderation queue never exposes private content. The backend runs the
policy checks when a message is sent (`lib/admin/moderation.ts` is a first-pass
reference) and pushes realtime events to staff tickets:

- `moderation:flagged` `{ conversationId, flags }`
- `conversation:updated` `{ conversationId, status, lastMessageAt }`

Staff get a realtime ticket from the same `POST /realtime/ticket`; the gateway
must only send admin events to staff and must never send message bodies in
them. In mock mode there is no socket and the console says so.

### Search, saved filters, admin activity

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/search?q=&groups=users,listings,…` | staff | `SearchHit[]`, at most 5 per group; the backend drops groups the caller can't view |
| GET | `/admin/accounts/activity` | `admins.manage` | `AdminActivity[]`: actions in 7 and 30 days, sensitive count, last action, top actions |

List filters may hold several values comma-separated (`status=pending,approved`).
Saved filters are stored in the browser (`localStorage`, URL query only); a
`/admin/me/saved-filters` endpoint can sync them later if wanted.

## Operations (SRS v1.2: APR, ADM-07/08/10, DMG, REF, RPT-A)

Types: `types/admin-ops.ts`. Service contract: `services/admin-ops-contract.ts`
(mock `services/mock/admin-ops.ts`, HTTP `services/http/admin-ops.ts`,
endpoints `endpoints.adminOps`). Every mutation carries `reason`; the backend
takes the actor from the token and writes the audit entry (with
`outcome: "denied" | "failed"` for refused attempts). Nothing in these
endpoints moves money: closing a payout stores the reference the accountant
typed after paying outside Stayverz.

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/admin/ops/overview` | any staff | `OpsOverview` counts for the dashboard |
| GET | `/admin/approvals` | `approvals.view` | `Page<ApprovalRequest>`; filters `status`, `type` (process, comma-separated), `q`, `from`, `to` |
| GET | `/admin/approvals/:id` | `approvals.view` | `ApprovalRequest` with `steps`, `stepIndex`, `history` |
| POST | `/admin/approvals` | `approvals.act` | `ApprovalInput` + reason. 422 `amount` (≤0, or payout/cash-out < 500 BDT), `payeeId`, `subjectId` (already has a live request; payout not pending/failed), host on payout hold. A payout subject moves to `processing` |
| POST | `/admin/approvals/:id/actions` | `approvals.act` | `{ action: recommend\|approve\|send_back\|reject }`; reason required except approve/recommend. 403 initiator acting (separation of duties), step needs Super Admin, actor already approved an earlier step; 409 not pending |
| POST | `/admin/approvals/:id/resubmit` | `approvals.act` | `{ amount }`, initiator only, only when `sent_back`; steps recomputed for the new amount |
| POST | `/admin/approvals/:id/close` | `finance.manage` | `{ method, reference, note }`; only when `approved`; not by the initiator. Marks the payout paid and writes ledger lines (`payout`, `claim_payout`); notifies host |
| GET | `/admin/approval-processes` | `approvals.view` | `ApprovalProcess[]` |
| PUT | `/admin/approval-processes/:id` | `approvals.configure` (Super Admin only) | steps (1–6): name, `approverRole`, `minAmount`, `actions` (must include approve). Applies to new requests |
| GET | `/admin/finance/payout-holds` | `finance.view` | `PayoutHold[]` |
| PUT / DELETE | `/admin/finance/payout-holds/:hostId` | `finance.manage` | place / release; reason required. While held, payouts cannot be sent for approval, processed or closed |
| GET | `/admin/resolution/claims` | `resolution.manage` | `Page<Claim>`; filters `status`, `type` (kind) |
| GET | `/admin/resolution/claims/:id` | `resolution.manage` | `ClaimDetail` incl. `fundLimit` (commission from the property, DMG-01). Evidence `url`s are short-lived signed URLs |
| POST | `/admin/resolution/claims/:id/decision` | `resolution.manage` | `{ outcome, approvedAmount, payer: guest\|fund\|none }` + reason. 422 while `awaiting_guest`; amount rules (full = requested, partial < requested). Fund above `fundLimit` creates a `damage_payout` approval (DMG-02); within limit writes a `claim_payout` ledger line; guest payer writes a pending collection line |
| POST | `/admin/resolution/claims/:id/escalate` · `/notes` · `/close` | `resolution.manage` | close refused while a fund approval is open |
| GET | `/admin/referrals` | `referrals.manage` | `Page<Referral>`; `status`, `type` (direction) |
| POST | `/admin/referrals/:id/review` | `referrals.manage` | `{ outcome: cleared\|void }`, flagged only |
| GET / PUT | `/admin/referral-rules[/:direction]` | `referrals.manage` | `ReferralRule`; changes logged, apply to new referrals (REF-02) |
| GET | `/admin/wallets` | `referrals.manage` | `Page<Wallet>` balances by kind with entries and expiry |
| POST | `/admin/wallets/:userId/credits` | `referrals.manage` | `{ kind: travel_credit\|loyalty, amount (1–50,000), expiresAt? }` |
| GET / PUT | `/admin/loyalty-settings` | `referrals.manage` | `LoyaltySettings` (REF-07/08) |
| GET / POST | `/admin/gift-cards` | `referrals.manage` | issue `{ amount 100–100,000, expiresAt ≤ 2 years, issuedToId? }`; server generates a unique code |
| POST | `/admin/gift-cards/:id/disable` | `referrals.manage` | active only |
| GET | `/admin/providers` | `providers.manage` | `Page<Provider>`; `status`, `type` (category id) |
| POST | `/admin/providers/:id/status` | `providers.manage` | `verified\|rejected\|suspended`; suspending/rejecting suspends their approved services |
| GET / PUT | `/admin/service-categories[/:id]` | `providers.manage` | `ServiceCategory` with `name` and `nameBn` |
| GET | `/admin/services` | `providers.manage` | `Page<ServiceItem>`; `status`, `type` (assistance\|experience) |
| POST | `/admin/services/:id/status` | `providers.manage` | approve needs a verified provider |
| PATCH | `/admin/services/:id` | `providers.manage` | `{ price 100–500,000, days: 0–6[] }` |
| GET | `/admin/reports/:name.csv` | `reports.view` | `{ csv }` for `AdminReport`; `from`, `to`. Export is audit-logged |

Separation of duties, step roles, thresholds and duplicate-action checks are
enforced in the mock service as the backend must enforce them; the UI hides
the buttons but is not the control. Permission refusals on pages and actions
are logged as `access.denied` (TC-ADM-06).

## Phase 2 additions (master spec)

All bodies carry `reason` as before; every mutation is audited by the API.

### Book for Guest

- `POST /admin/reservations/quote` → `BookingQuote` (`nights`, `nightly[]`, `nightsTotal`, `cleaningFee`, `extraGuestFee`, `discount`, `serviceFee`, `serviceFeeRate`, `total`, `commission`, `hostPayout`, `conflicts[]`, `problems[]`). Never changes data.
- `POST /admin/reservations/for-guest` `{ listingId, guestId, checkIn, checkOut, adults, children, specialRequests, paymentMethod: cash|admin_recorded, paymentStatus: pending|paid|failed }` → `AdminReservation` with `createdBy`, `createdReason`, `paymentHistory`. 422 `booking:<problem>` (`dates`, `min_nights`, `too_long`, `too_many_guests`, `unavailable`, `not_bookable`, `not_guest`, `guest_inactive`). Must be atomic with the availability check (no overlaps). Permission `reservations.create`.
- `PUT /admin/reservations/:id/payment` `{ status: paid|failed|refunded }`: pending→paid/failed, failed→paid, paid→refunded. Permission `finance.manage`. A transition to paid fires the referral reward.

### Property-wise calendar

- `GET /admin/calendar?month=YYYY-MM&from&to&q&address&phone&city&hostId&filter=all|booked|pending|blocked|free&page&pageSize` (`q` matches title/host, `address` area/city, `phone` the host's phone digits; `from`/`to` (YYYY-MM-DD, at most 62 nights) replace the month's dates for the 7 and 14 day views) → `CalendarGrid { month, days[], today, rows[], total, page, pageSize, cities[] }`; each row has `hostPhone`, `address`, `days[] { date, state: available|booked|pending|blocked|unavailable, price, customPrice }` and `stays[] { reservationId, code, guestName, status, checkIn, checkOut }`.
- `PUT /admin/listings/:id/availability` `{ dates[], blocked }`: nights held by a reservation are skipped; 409 when every night is held.
- `PUT /admin/listings/:id/prices` `{ dates[], price | null }` → `{ changed, skipped[] }`; `null` resets to the listing's prices; booked nights keep their sold price. Permission `listings.manage`.

### Chat console

- `GET /admin/support/conversations/inbox?q&filter=all|unread|host|guest|provider|flagged|suspended&preview=true|false` → `ChatInboxItem[]` (summary + `preview`, `previewSender`; previews only with `chat.private`).
- `GET /admin/support/conversations/:id/messages?since=ISO` → `{ conversation, messages[] }` (stand-in for realtime; production should push over the gateway).
- `POST …/:id/read`; `PUT …/:id/intervention { on }` (logged both ways, posts a system notice); `POST …/:id/support-messages { body, attachments[] }` → sender is always "Stayverz Support", 409 unless intervention is on; `POST …/:id/notes { body }` (internal, never shown to participants); `PUT …/:id/messaging { suspended }`; `POST …/:id/report/resolve`; `GET …/:id/history` (audit entries). Message bodies need `chat.private`; moderation needs `support.manage`.
- `ConversationSummary` gains `kind` (`booking|host_support|guest_support|provider_support`), `party`, `bookingCode`, `unread`, `messagingSuspended`, `intervention`; `ConversationMessage` gains `internal`, `attachments[]` and senders `provider`, `system`.

### Referrals

- `GET /admin/referrals/codes?q&role&page` → `Page<ReferralCode { userId, name, role, code, url, createdAt, referred, credited, earned }>`; codes are created once per user and never change.
- `GET /admin/referrals/codes/:userId` → `ReferralCode & { referredBy: Referral | null }`.
- `POST /admin/referrals/attributions { refereeId, code, signals { phone, device, payment } }` → `Referral`; 422 when the code does not exist, self-referral, or the user was already referred. Public registration must call the same rule.
- `POST /admin/referrals/:id/decision { status: approved|rejected|withdrawn }`; `POST /admin/referrals/:id/adjustments { amount }` (signed, wallet never below zero); `GET /admin/referrals/analytics` → `ReferralAnalytics`.
- Reward engine (server-side): on the referred user's first paid booking meeting the rule (`enabled`, `minBooking`, `campaignStart/End`, `validityDays`, `maxRewardsPerReferrer`, `capPerReferee`), compute both rewards once; fraud signals → `flagged` (review queue), else credit the wallets (`rewardExpiryDays`) and mark `credited`. Statuses: `pending | flagged | approved | credited | rejected | withdrawn` (old `vested` = credited, `void` = rejected).
- `ReferralRule` gains `minBooking`, `campaignStart`, `campaignEnd`, `maxRewardsPerReferrer`, `rewardExpiryDays`.
