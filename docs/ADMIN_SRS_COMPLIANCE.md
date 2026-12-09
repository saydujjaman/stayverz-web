# Admin and Super Admin: SRS v1.2 compliance

Source: Stayverz SRS v1.2 (25 Nov 2026). This maps every Admin / Super Admin
requirement to what exists in the frontend today. Everything runs on mock
data (`STAYVERZ_API_MODE=mock`); mock changes persist in `.mock-data/`.
"Test evidence" names how it was checked in this phase: **B** = exercised in
the browser on the dev server, **C** = covered by `tsc` / `lint` /
`next build` only, **R** = code review of the mock rule. No automated test
suite exists yet.

Status labels: IMPLEMENTED (works in mock mode) · PARTIAL · UI ONLY ·
MOCK ONLY · NOT IMPLEMENTED · BACKEND REQUIRED · OUT OF SCOPE.

Services: `adminApi()` = `services/admin-contract.ts`; `adminOpsApi()` =
`services/admin-ops-contract.ts`. Endpoints: `docs/ADMIN_API_CONTRACT.md`.
Every row is also BACKEND REQUIRED for real enforcement: the mock enforces
the rules so the UI behaves correctly, but security lives in the API.

## 3.11 Admin portal (ADM)

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ADM-01 | Dashboard: GMV, bookings, revenue, active listings, new users, cancellations by period | PARTIAL | Overview · `/admin/dashboard`, `/admin/finance` | `adminApi().overview`, `finance.overview` | Figures derive from the shared seed (users, listings, reservations, ledger); monthly revenue chart; new "Waiting for staff" alerts from `adminOpsApi().overview` · B | `/admin/overview` aggregates | No date-range filter on the overview cards; "new users by period" not shown |
| ADM-02 | Search users, full profile, suspend/reinstate, manual ID review | IMPLEMENTED | Users · `/admin/users`, `/admin/users/[id]` | `adminApi().users.*` | Search/filters, profile with bookings, listings, payouts, activity; suspend/block/reactivate with reason; NID review with reason-gated document access; bulk verification · B (earlier phase), C | Session revocation on suspend (TC-ADM-01), document signed URLs | Profile does not list the user's messages or reviews |
| ADM-03 | Approve, edit, unlist, suspend listings; appeals; featured / high-end / category / Top Host labels | PARTIAL | Listings · `/admin/listings`, `/admin/listings/[id]` | `adminApi().listings.*` | Moderation states, bulk approve/reject/suspend with per-record results, edit on behalf with audit, visibility, availability · C | Notifications to host (TC-ADM-02) | No appeal queue; no featured / high-end / Top Host labels on listings |
| ADM-04 | Configure listing types, required fields, scoring fields/weights, pricing-rule options | PARTIAL | Listing setup · `/admin/listing-config` → Host "Add a place" | `adminApi().listingConfig`, `services/mock/listing-config-store.ts`, `lib/listing-config/apply.ts` | Types, counters, amenities, house rules, price range, discounts, media limits, locations, custom fields; **Host Journey now reads the same config**: new drafts take defaults, disabled options cannot be newly chosen (422) but saved values stay readable, custom fields render on their step and are validated · B (custom field shown on Place step) | Same rules server-side; `customFields` + `values.custom` in the draft API; cache tag purge | Scoring fields/weights not configurable; option labels English only (`labelBn` planned); Admin Live Preview shares the definitions but not the Host step components |
| ADM-05 | "Get Stayverz involved" queue: booking link, chat, evidence; take over, assign, notes, close | PARTIAL | Support · `/admin/support`, `/admin/support/[id]`, `/admin/support/conversations` | `adminApi().support.*` | Ticket queue, assign, priority, status, notes, reply as Stayverz Support, conversation access with reason · C | Realtime, case creation from chat | No SLA timers or saved replies (ADX-03); evidence previews only in Resolution Centre |
| ADM-06 | View/modify bookings, cancel/rebook on behalf, policy overrides | PARTIAL | Reservations · `/admin/reservations`, `/admin/reservations/[id]` | `adminApi().reservations.*` | List, filters, detail, status changes with reason, admin calendar block/unblock · C | Rebooking, refunds calculation | No rebook flow; no explicit cancellation-policy override field |
| ADM-07 | Resolution Centre: money requests and damage claims, decide, trigger collection or payout | IMPLEMENTED | Resolution Centre · `/admin/resolution`, `/admin/resolution/[id]` | `adminOpsApi().claims.*` | Queue with status/kind filters and deadlines; evidence previews; guest response; approve / partly approve / reject with mandatory reason; payer guest (pending collection ledger line) or fund (ledger line, or approval above limit); escalate; internal notes; close; history and audit · B (CLM-5101 → fund approval APR-2411) | Payment collection, notifications, scheduler | Guests' evidence upload and responses are seed data only |
| ADM-08 | Finance: transactions, invoices, escrow, payout release/hold, refunds, chargebacks, commission/gateway fees, reconciliation | PARTIAL | Finance · `/admin/finance/*`, payout hold on `/admin/users/[id]` | `adminApi().finance.*`, `adminOpsApi().payoutHolds` | Ledger, payouts through approval, refunds decisions, commission settings (sensitive), CSV exports; **payout hold/release** blocks sending, processing and closing payouts (TC-ADM-05) · C | Gateway, escrow ledger, invoices | No invoices, escrow or chargeback screens; gateway-fee setting not separate; reconciliation = CSV exports only |
| ADM-09 | Configure Deals thresholds, stacking, pre-approval expiry, review window, masking, retention | PARTIAL | Settings · `/admin/settings` | `adminApi().settings.*` | Coupon stacking toggle and max discount, booking and cancellation settings, security · C | Settings engine | Deals threshold, pre-approval expiry, review window, masking and retention settings not present |
| ADM-10 | Assistance categories/types, provider verification, Experiences approval | IMPLEMENTED | Providers · `/admin/providers`, `/admin/providers/services`, `/admin/providers/categories` | `adminOpsApi().providers.*` | Provider verify / reject / suspend / reinstate with reasons (suspend cascades to services); services approve / reject / suspend (approval requires verified provider); price and weekday availability edit; categories en/bn with enable/disable · C, R | Provider onboarding, documents storage | Service *types* inside categories not modelled; provider documents are names only; AST-11 separate commission not configurable |
| ADM-11 | AI packages, approved examples, internal knowledge | NOT IMPLEMENTED | — | — | — | AI service | P2; out of this phase |
| ADM-12 | Content: featured content, blog, page metadata, programmatic SEO, help articles, notification templates, legal pages | PARTIAL | Blog · `/admin/blog/*`; public `/[lang]/blog` | `adminApi().blog.*`, `publicBlogService` | Articles en/bn, draft/scheduled/published, SEO fields, categories, authors; only published in sitemap · C (earlier phase) | CMS API | Help articles, notification templates, legal pages and page metadata editors not built |
| ADM-13 | Campaigns: coupons, referral rules, in-app offers | IMPLEMENTED | Coupons, Offers, Referrals · `/admin/coupons`, `/admin/offers`, `/admin/referrals/rules` | `adminApi().coupons/offers`, `adminOpsApi().referrals` | Coupon CRUD with limits; offers; referral rules per direction (logged, apply to new referrals) · C | — | Campaign landing pages with host opt-in (DSC-26) not built |
| ADM-14 | Staff roles and permissions, audit log of every admin action, 2FA | IMPLEMENTED (mock) | Admin accounts, Audit, `/admin-verify` · `/admin/admins`, `/admin/admins/[id]`, `/admin/audit` | `adminApi().admins.*`, `adminApi().twoFactor.*`, `config/admin-permissions.ts`, `config/admin-role-templates.ts` | **Role templates** (operations, support, trust & safety, finance, content) pre-fill the permission editor; list and detail show the matching template or "Custom". **Per-action permissions**: each permission is tagged view / edit / delete / approve / export / sensitive, and export, delete and publish are now separate (`finance.export`, `reports.export`, `coupons.delete`, `blog.publish`, `blog.delete`), with buttons hidden and actions refused without them; older saved accounts are migrated so nobody loses access. **2FA enforced**: with Settings → Security "require 2FA" on (or once an admin enrolled), the console does not open until the session passes an authenticator code (RFC 6238 TOTP, real codes from any authenticator app); first sign-in walks through set-up; 5 wrong codes lock 15 min; Super Admin can reset an admin's 2FA (`users.two_factor_reset`); enable, failures and resets are audited. Refused access is logged as `access.denied` · B (Super Admin: set-up page shown, wrong code refused and audited, right code opened the dashboard; template picker filled Support permissions) | Same checks server-side; 403 `two_factor_required` on every admin endpoint; TOTP secret storage | No recovery codes; no QR code image (key + `otpauth://` link only); templates are fixed in code, not editable by the Super Admin |

## 3.16.8 Approval workflow and host payouts (APR)

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| APR-01 | General approval engine for payouts, refunds, damage payouts, referral cash-outs, other processes | IMPLEMENTED | Approvals · `/admin/approvals` | `adminOpsApi().approvals.*` | Five processes; requests from payouts page ("Send for approval"), damage decisions above limit, new request dialog (refund, adjustment), seeded cash-out · B | Persistence, notifications | Super Admin cannot add new process *types* (only configure the five) |
| APR-02 | Super admin configures steps, role per step, actions, thresholds adding approvers | IMPLEMENTED | `/admin/approvals/workflows` | `approvals.processes/saveProcess` | Steps (1–6), approver role, min amount, allowed actions; Super-Admin-only edit; audited · C | — | Roles are Admin vs Super Admin, not SRS staff roles |
| APR-03 | Payouts due daily after check-in (min 500), initiated, approved, paid by accountant with reference and note, closed, notifications | PARTIAL | Payouts → Approvals | `approvals.create/act/close` | Minimum 500 BDT enforced; close records method, reference and note; payout marked paid; ledger `payout` line · B (approve), R (close) | Daily due-date scheduler, notifications, real payment | Due-date generation is seed data; notifications not sent |
| APR-04 | Every action records user, time, comment; full log visible; nobody approves own request | IMPLEMENTED | `/admin/approvals/[id]` | `approvals.act` | History with actor, time, step, comment; initiator blocked (403, logged as denied); same person cannot approve two steps · B (TC-APR-02 equivalent) | — | — |
| APR-05 | Access to each step is role-based | IMPLEMENTED | same | same | Super-Admin-only steps refused for Admins (403, logged) · R | — | — |
| APR-06 | Stayverz pays only the primary host | MOCK ONLY | Payouts | — | Payout payees are hosts from the seed; co-hosts never appear as payees · R | Enforce in payout generation | — |
| TC-APR-01 | 60,000 payout above 50,000 needs two approvals | IMPLEMENTED | seed workflow "Second approver (above 50,000)" | — | APR-2400 (91,180) shows two steps · B | — | — |
| TC-APR-03 | Send back with comment returns to initiator | IMPLEMENTED | `/admin/approvals/[id]` | `act`, `resubmit` | Send back requires comment; initiator resubmits (amount editable, steps recomputed) · R | — | — |

## 3.16.9 Referral and loyalty (REF) and gift cards

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REF-01 | One link/code per user, all four directions | MOCK ONLY | `/admin/referrals` | `referrals.list` | Seeded referrals across all directions with codes · C | Code generation, sharing | Admin does not create codes; users do |
| REF-02 | Rules per direction: rewards, type, qualifying events, caps, validity; logged; apply to new | IMPLEMENTED | `/admin/referrals/rules` | `referrals.saveRule` | Edit dialog with validation; audit with field diffs · C | — | Booking-type eligibility per rule not modelled |
| REF-03 | Defaults (250 BDT guest; 5% commission × first 3, cap 10,000 host) | IMPLEMENTED | seed rules | — | Seed defaults match · R | Reward calculation | — |
| REF-04 | Issue on confirmation, vest on completion, reverse on cancellation | BACKEND REQUIRED | — | — | Statuses pending / vested / void shown | Booking events | No lifecycle simulation |
| REF-05 | Self-referral blocked via device/phone/payment/NID; flagged for review | PARTIAL | `/admin/referrals?status=flagged` | `referrals.review` | Flags shown; clear or void with mandatory reason · C | Fraud signals | Detection itself is backend |
| REF-06 | Guests spend on platform; hosts cash out vested rewards through approval | PARTIAL | Approvals (referral cash-out) | `approvals.*` | Seeded host cash-out request in the approval queue · B | Wallet ledger | Cash-out requests are created by hosts (host app not built) |
| REF-07 | Loyalty credit (1%, 12 months, cap) | PARTIAL | `/admin/referrals/rules` (loyalty), `/admin/referrals/wallets` | `referrals.loyalty/saveLoyalty`, `wallets` | Settings editable; wallets show loyalty balance and expiry · C | Earning and expiry engine | — |
| REF-08 | Points convert 1 = 1 BDT (configurable) | IMPLEMENTED | loyalty settings | same | `pointValue` editable · C | — | — |
| REF-09 | Wallet shows balances with expiry; only refunds withdrawable via approval | PARTIAL | `/admin/referrals/wallets` | `wallets`, `grantCredit` | Balances by kind, next expiry; admin grants travel/loyalty credit (DSC-25) with reason · C | Guest wallet UI, refund withdrawal | Refund withdrawal request flow not built |
| DSC-24 | Gift cards | PARTIAL | `/admin/referrals/gift-cards` | `giftCards/issueGiftCard/disableGiftCard` | Issue (amount, expiry, optional guest → wallet), disable, expiry status · C | Purchase and redemption | Users buying and sending cards is not built |
| DSC-25 | Admin issues travel credit with amount, reason, expiry | IMPLEMENTED | `/admin/referrals/wallets` | `grantCredit` | Mandatory reason, audited · C | — | — |

## 3.16.10 Damage protection fund (DMG)

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DMG-01 | Unpaid approved claim: fund pays up to commission from that property | IMPLEMENTED | `/admin/resolution/[id]` | `claims.decide` | Fund limit computed from completed reservations' commission; within limit writes `claim_payout` ledger line · R | Payment | — |
| DMG-02 | Above limit allowed, raises alert, goes through approval | IMPLEMENTED | same → `/admin/approvals/[id]` | `claims.decide` → `approvals.create` | 8,000 claim vs 1,383 limit created `damage_payout` approval (APR-2411) · B | — | Alert is the approval queue item and dashboard count, no email |
| DMG-03 | Recovery from guest credited back | NOT IMPLEMENTED | — | — | — | Collections | — |
| DMG-04 | 14 days to file, 24 h guest response, escalation, decide within 14 days | PARTIAL | Resolution list deadlines | `claims.*` | Deadlines stored and shown (overdue in red); awaiting-guest past 24 h auto-escalates on read; manual escalate · R | Scheduler | Filing window not enforced (claims are seeded) |
| DMG-05 | No security deposits at launch | OUT OF SCOPE | — | — | — | — | — |

## Reports (RPT, RPT-A, ADX)

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RPT-01 / ADX-01 | Date-range filters, sorting, CSV/Excel export; PDF statements | PARTIAL | `/admin/reports`, `/admin/reports/statement`, list exports | `adminOpsApi().reports.exportCsv`, `adminApi().finance.exportCsv` | 12 report CSVs (UTF-8 BOM, opens in Excel) with period; exports audited; host statement printable to PDF · C | Server-side export | No native .xlsx; location filter (TC RPT-01) not available |
| RPT-02 | Figures from ledger and bookings | MOCK ONLY | — | — | Reports read the same seed ledger · R | Ledger | — |
| RPT-03 | Scheduled report emails | NOT IMPLEMENTED | — | — | — | Scheduler, email | — |
| RPT-A01–A04, A06–A09, A11, A12, A18 | Business, revenue, payouts, refunds, discounts, referrals, users, supply, support, claims, audit | PARTIAL | `/admin/reports` | same | One CSV each (users, listings, reservations, revenue, payouts, refunds, coupons, referrals, support, claims, approvals, admin activity) · C | Report queries | Raw rows, no aggregated KPIs per report |
| RPT-A05, A10, A13–A17 | Escrow, funnel, trust & safety, reviews, experiences, AI, tax | NOT IMPLEMENTED | — | — | — | Data sources | — |
| ADX-03 | Support assignment, SLA timers, saved responses, escalation | PARTIAL | Support | `support.*` | Assignment and priority only · C | — | SLA, saved replies, escalation missing |
| ADX-04 | View app as a user (logged) | NOT IMPLEMENTED | — | — | — | Impersonation tokens | Deliberately not built in the UI (no impersonation) |
| ADX-05 / ADX-07 | Risk rules; block emails/phones/devices | NOT IMPLEMENTED | — | — | — | Risk engine | — |
| ADX-06 | Remove reviews with reason | NOT IMPLEMENTED | — | — | — | Reviews API | — |
| ADX-08 | Versioned legal pages and acceptance | NOT IMPLEMENTED | — | — | — | CMS | — |
| ADX-09 | Configure cancellation policies, languages, currencies, feature flags | PARTIAL | Settings, Languages | `settings.*` | Cancellation settings, language enable/default and translations · C | — | Currencies and feature flags missing |

## Listings, categories, settings, chat (cross-cutting admin rules)

| ID | Requirement (short) | Status | Module · route | API service | Mock workflow · evidence | Backend dependency | Remaining limitation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LST-02 / CAT-01–03 | Categories and per-category fields in a form builder | PARTIAL | `/admin/listing-config` | `listingConfig` | Home/property types and custom fields (text, number, select, yes/no) per step; Host Journey reads them · B | — | Per-category field sets, multi-select/date/file field types, top-menu ordering not built |
| LST-04 | Minimum photo count admin-configurable | PARTIAL | listing setup media | `listingConfig` | `minPhotos` used by admin approval checks · R | — | Host Journey photo step still requires at least one photo, not `minPhotos` |
| LST-11 / BKG-05 | Listing score weights; ranking weights | NOT IMPLEMENTED | — | — | — | Search | — |
| BKG-04 | Featured, high-end, Top Host labels | NOT IMPLEMENTED | — | — | — | — | (offers have a featured flag only) |
| AST-02 | Service categories and types | PARTIAL | `/admin/providers/categories` | `providers.saveCategory` | Categories en/bn · C | — | Types within categories missing |
| AST-11 | Separate commission for Assistance and Experiences | NOT IMPLEMENTED | — | — | — | — | — |
| VER-01 / VER-02 | Verification before publishing; manual NID review | IMPLEMENTED | Users, Providers | `users.setVerification`, `providers.setStatus` | Host verification and provider verification with reasons · C | Duplicate detection | — |
| SET-01–03 | Settings engine, global → category → host → listing, ranges | PARTIAL | `/admin/settings` | `settings.*` | Global settings only · C | Settings engine | No category/host/listing levels or host ranges |
| SET-04 | Every setting change audited with old and new value | IMPLEMENTED | Audit | all settings saves | Field diffs in audit log · C | — | — |
| CHT-10 / CHT-11 / MSG-08 | Stayverz inbox; chat monitor view-only, intercept per role; originals retained | PARTIAL | `/admin/support/conversations`, `/admin/support/moderation` | `support.*` | Reason-gated private access (`chat.private`), flag/archive, hide/show messages keeping originals, reply as Stayverz Support · C | Realtime, retention | Inbox across channels not unified |
| MSG-03 / CHT-05 | Contact masking and retention rules configurable | NOT IMPLEMENTED | — | — | — | Messaging service | — |
| COH-06 | Role-based protection of personal data in admin | PARTIAL | permissions | — | Document and private-chat access need permissions and reasons, always audited · R | Backend enforcement | — |
| MED-04 | Duplicate-image check switch | NOT IMPLEMENTED | — | — | — | Media service | — |
| CUR-01, INV-02, INV-07 | Currency override, invoice settings, split invoices | NOT IMPLEMENTED | — | — | — | Billing | — |
| DSC-04 / DSC-05 | Stacking order, max total discount, price floor | PARTIAL | Settings → coupons | `settings` | Stacking on/off and max discount rate · C | Pricing engine | No order of application or price floor |
| DSC-20 / DSC-22 / DSC-23 / DSC-26 | Commission discounts, first-booking offer, coupons, campaigns | PARTIAL | Coupons, Offers | `coupons.*`, `offers.*` | Coupons: fixed/%, max, minimum, dates, usage and per-user limits, first booking only, restrictions; usage report · C | Pricing engine | Coupons have no host-funded vs platform-funded field or campaign budget; no bulk codes; commission discounts and campaigns not built |

## English and Bangla

Every admin key in `messages/en.json` now has a Bangla text in
`messages/bn.json` (the 933 earlier-phase keys were translated in this
phase), so the Bangla admin console no longer falls back to English. Product
names, codes and units (bKash, BDT, CSV, URL, Open Graph) stay in Latin
script. A native-speaker review is still recommended before launch.

## Test results (this phase)

- `npx tsc --noEmit`: pass.
- `npm run lint`: pass (0 errors, 0 warnings after fix).
- `npm run build`: pass.
- Browser (dev server, mock mode): Super Admin approved step 1 of APR-2400;
  step 2 was then refused ("You approved an earlier step"), and the refused
  attempt was audited. Damage claim CLM-5101 (8,000, fund limit 1,383) was
  approved with fund payer and created approval APR-2411. Host "Add a place"
  started a new draft that shows the admin custom field "Which floor is the
  place on?" on the Place step. Mock data persisted to `.mock-data/`.
- Not yet verified in the browser: workflows editor save, gift card issue,
  provider/service actions, reports download, mobile layouts of the new
  screens, Bangla rendering of the new screens.

## Test results (roles, 2FA and Bangla phase)

- `npx tsc --noEmit`, `npm run lint`, `npm run build`: pass.
- Browser (dev server, mock mode, Bangla UI): Super Admin sign-in was sent to
  `/admin-verify` with the set-up steps; a wrong code was refused with the
  Bangla error and audited `admin.two_factor_failed`; the current code opened
  `/admin/dashboard`. `/admin/admins` showed template names ("Custom",
  "Operations admin") and 2FA state; choosing the Support template in the
  permission editor ticked exactly the support permissions.
- Not verified in the browser: the 15-minute lockout, Super Admin 2FA reset,
  hidden export/delete/publish buttons for an admin without those permissions.

## Master spec, phase 2 (templates, cards, Book for Guest, calendar, chat, referrals)

| # | Requirement | Status | Where | Evidence |
|---|---|---|---|---|
| 2.1 | Granular permissions (view/create/edit/delete/approve/export/sensitive) on nav, pages, buttons, forms and services; refusals audited `access.denied` | IMPLEMENTED (mock) · BACKEND REQUIRED | `config/admin-permissions.ts`, `requirePermission`, `staffWith` | B (Super Admin), C; hiding for a restricted admin NOT VERIFIED in browser |
| 2.2 | Eight role templates; create/edit/assign/activate; per-admin overrides shown apart; effective permissions | IMPLEMENTED (mock) | `/admin/admins`, `/admin/admins/templates` | B (template picker), C |
| 2.3 | Bangla for every admin string | IMPLEMENTED | `messages/bn.json` | `npm run i18n:check` 2017/2017; Bangla screens B for 2FA, booking, calendar |
| 2.4 | 2FA: TOTP enrol/verify, 8 recovery codes, 5 failures → 15 min lock, Super Admin reset | MOCK ONLY (demo code shown in mock mode) · BACKEND REQUIRED | `/admin-verify`, `/admin/security` | B (sign-in with code); lockout and reset NOT VERIFIED |
| 3 | Listing cards default (cover + 2 photos, count, status incl. In review/Unlisted, host, booked/total from reservations, dates, actions); table view kept | IMPLEMENTED | `/admin/listings` (`?view=table`) | B (phase 1), C |
| 4 | Book for Guest wizard (property, guest search, dates/party/requests with availability, price breakdown, mock payment cash/admin-recorded pending/paid/failed, confirmation with reference, creator, reason, audit); no overlaps; calendar, counts and Finance updated | IMPLEMENTED (mock payment only) | `/admin/reservations/new`, entry points on cards, listing detail, reservations list, guest profile | B: HM61017 created and paid; overlapping dates refused with the conflicting nights; reservation shows creator, reason, payment history; stay appears as a bar in the calendar |
| 5 | Property-wise monthly calendar: sticky property column and date header, prev/next/today, five states, stay bars with guest and reference, block/unblock, custom nightly price, range selection, filters/search, booked nights locked, audit + persistence | IMPLEMENTED | `/admin/calendar` | B: Shift-range block of 3 nights; custom price 9,999 shown with marker; booked nights not selectable and refused by the service |
| 6 | WhatsApp-style chat: inbox (avatar, type, listing, booking, preview, time, unread, filters, search); conversation (date separators, bubbles, attachments, in-chat search with next/previous); monitor by default; intervention toggle logged; replies as "Stayverz Support"; internal notes; flag/clear, resolve report, suspend/restore messaging, hide message, moderation history; mobile list/conversation screens; mock realtime | IMPLEMENTED (mock realtime by polling) · BACKEND REQUIRED (gateway) | `/admin/support/chat` (table view kept) | B: monitor-only notice, internal note, intervention on (system notice), support reply, search 2 hits, simulated incoming message arrived by polling, suspend blocked further messages; mobile layout NOT VERIFIED; attachments are names only (no upload) |
| 7 | Referrals: stable code + link per user, attribution at registration (exists, permanent, no self, no duplicate), reward once on first eligible paid booking, rules (fixed/%, min booking, campaign dates, limit per referrer, cap, reward expiry), statuses Pending/Flagged/Approved/Credited/Rejected/Withdrawn, fraud review queue, analytics, manual adjustments with reason | IMPLEMENTED (mock) · BACKEND REQUIRED | `/admin/referrals`, `/codes`, `/rules`, `/wallets`, user profile panel, host create form | B: sign-up with ARIFY273 → paid booking HM61040 → credited 250 BDT to Arif Chowdhury's wallet automatically; same-device sign-up → paid booking → held in review → cleared → credited |
| 7 | Referral page for each user (public/guest/host side) | NOT IMPLEMENTED (outside the admin console; Host Dashboard left untouched) | — | — |
| 8 | Shared data across modules, persisted through restart | IMPLEMENTED (mock) | `.mock-data/admin.json`, `.mock-data/admin-ops.json` | B (bookings show in calendar, listings counts, Finance transactions, referral credit) |

## Test results (master spec phase 2)

- `npx tsc --noEmit`: pass. `npm run lint`: pass (0 problems). `npm run i18n:check`: bn 2017/2017.
- `npm run build`: pass (all new routes prerendered as partial prerender).
- Not verified in the browser: hidden buttons for a restricted admin, 2FA lockout and reset, chat and calendar on a phone-sized screen, rules editor save with campaign dates, reward withdrawal and manual adjustment, Bangla on the chat and referral screens.
