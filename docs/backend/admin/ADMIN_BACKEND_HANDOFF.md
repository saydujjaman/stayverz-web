# Backend handoff: building the Admin API

## 1. What the backend owns

Database, business logic, authentication and sessions, authorisation on every
endpoint, two-step verification, payments and the ledger, financial
calculations, referral reward processing, file storage and signed URLs,
export generation, notifications and email, realtime gateway, AI providers,
audit logging. The Next.js app has none of these: it renders, validates input
for good error messages, and calls the API. There are no Next.js API routes
standing in for the backend, and none should be added.

## 2. Contract rules you must keep

1. Paths, methods, bodies and responses exactly as in [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml). The frontend validates response shapes and fails loudly on drift.
2. The envelope `{ success, data, message }` / `{ success: false, data: null, code, message, errors, requestId }`.
3. Permission checks from your own records on every request; 2FA gate on `/admin/*`.
4. `reason` on admin mutations; required (≥ 5) where marked; actor from the token.
5. One audit entry per mutation and per sensitive read.
6. Transactions and row locks for nights, money, wallets, approvals; `Idempotency-Key` where marked.
7. Server-side filtering, search, sorting and paging for every list.

## 3. Module dependencies and build order

| Phase | Modules | Why this order | Depends on |
| --- | --- | --- | --- |
| 1 Foundation | Auth, sessions, staff accounts, permissions, 2FA, audit log, error envelope, files/signed URLs | Every other endpoint needs them | — |
| 2 Core data | Users and co-hosts, listings and listing config, availability nights | Everything else references users and listings | 1 |
| 3 Bookings | Calendar grid and prices, reservations, Book for Guest (quote, create), payment records | Needs listings and nights; double-booking guard | 2 |
| 4 Money | Ledger, finance overview, transactions, payouts, refunds, commission, payout holds | Built on reservations | 3 |
| 5 Workflows | Approvals engine and processes, Resolution Centre and damage fund | Payout and claim money flows through approvals | 4 |
| 6 Growth | Coupons and offers, referrals (codes, attribution, reward engine), wallets, loyalty, gift cards | Rewards trigger on paid bookings; wallets are a ledger | 3, 4 |
| 7 Support | Tickets, conversations, moderation, intervention, Stayverz Support messages, realtime gateway | Needs users, reservations | 2, 3 |
| 8 Catalogue | Providers, service categories, services | Independent | 1 |
| 9 Content and settings | Blog, taxonomy, settings sections, theme, languages, translations | Independent | 1 |
| 10 Reporting | Direct CSVs, export jobs (PDF, Excel, CSV, DOCX), dashboard overview, ops overview, global search | Read everything else | 2–9 |

Phases 8 and 9 can run in parallel with 3–7.

## 4. Acceptance criteria (per module, tested through the console in API mode)

**Foundation**
- Staff sign in, are sent to 2FA when required, and every `/admin/*` call before verification answers 403 `two_factor_required`.
- An Admin without a permission gets 403 on the endpoint even with a hand-made request, and an `access.denied` audit entry appears.
- Super-Admin-only permissions cannot be granted to an Admin.
- Disabling an admin or suspending a user ends their sessions on the next request.

**Users** — search, filters and paging come from the API; suspend/restore with reason; verification and bulk verification with per-record results; document access returns expiring URLs and is audited; co-host create, change scope and listings, remove; password reset email.

**Listings** — moderation transitions and approval checks enforced; request changes; edit on the host's behalf keeps the host as owner and audits `onBehalfOf`; visibility; block/unblock skips booked nights; listing config versioned.

**Calendar** — grid for month, 7 and 14 days with every night per row; filters; custom prices and reset; booked nights keep their price; per-row horizontal scrolling in the UI keeps working (it only needs every night in `days`).

**Reservations** — two staff booking the same nights at the same time: exactly one succeeds, the other gets 409. Quote equals the created price. Status and payment transitions enforced; idempotent retries return the first result.

**Finance** — ledger lines exist for every money event; overview figures reconcile with the ledger; payouts blocked while on hold; refunds decided once; commission changes affect new bookings only; finance exports respect filters.

**Approvals** — initiator cannot act; same person cannot approve two steps; Super-Admin steps refuse Admins; thresholds add steps; send back → resubmit recomputes; close records payment and marks payout paid.

**Resolution** — decisions respect amounts and payer; above-limit fund decisions create a damage payout approval; close blocked while it is open.

**Support and chat** — previews and bodies only with chat.private and a logged reason; intervention on/off posts a notice; Support messages refused unless intervention is on; notes never reach participants; messaging suspension blocks participants; realtime updates arrive.

**Coupons, offers** — unique codes; derived status; soft delete keeps usage.

**Referrals and wallets** — one attribution per user, no self-referral; reward only on the first qualifying paid booking; flagged review; approve credits both wallets once; withdraw cannot take a wallet below zero; gift card codes generated server-side.

**Providers** — suspending a provider suspends their services; services need a verified provider.

**Content and settings** — slugs unique per locale; scheduled posts publish on time; security, theme and languages are Super Admin only; settings history keeps old and new values.

**Exports** — PDF/Excel/DOCX jobs complete, download through a 5-minute signed URL, expire after 24 h; a removed permission blocks download; files match the screen's filters; every request and download is audited.

## 5. Non-functional expectations

- p95 under 300 ms for list endpoints at 20 rows; indexes in [ADMIN_DATABASE_DESIGN.md](ADMIN_DATABASE_DESIGN.md).
- Structured logs with `requestId`; no tokens, passwords, document URLs or message bodies in logs.
- Rate limits as in the specification conventions.
- Backups and point-in-time recovery for the ledger and audit tables.

## 6. Open questions for the Backend Team and product owner

1. Token model: opaque rotating session token (proposed) or JWT + refresh token? Idle timeout for staff?
2. Exact sign-in lockout and rate-limit numbers (proposed 5 / 15 min; 10/min per IP).
3. Net platform revenue: treatment of gateway fees and damage-fund claim payouts.
4. Who bears payment gateway fees; escrow accounts and timing.
5. Chargebacks: data model and screens (none in the console).
6. Refunds above a threshold: through the refund approval process or direct decision?
7. Staff cancellation-policy override (ADM-06) and rebooking flow: not in the console.
8. Damage fund limit period (lifetime commission of the property, or a window).
9. Whether the decider of a claim may approve the resulting damage payout.
10. Referral reward reversal timing when the qualifying booking is cancelled (REF-04).
11. Export row caps (proposed 10,000 direct CSV, 100,000 per job) and currency symbol in PDFs.
12. Audit log retention period and IP/user-agent display in the console.
13. Dashboard date-range parameters (ADM-01 "by period").
14. Listing filters requested but not in the UI: district/location, price range; reservation filters: payment status, booking-date range, amount range.
15. Inbox and coupon-usage pagination for very large volumes.
16. Mechanism for the backend to revalidate the public blog cache after scheduled publishing.
17. Attachment types and size limits for Stayverz Support messages.
18. Whether editing a role template should update accounts created from it.
