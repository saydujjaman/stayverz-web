# Authentication, two-factor and permissions (Admin and Super Admin)

Status: PROPOSED. Frontend code: `lib/auth/*`, `app/session/refresh`,
`config/session.ts`, `config/admin-permissions.ts`,
`config/admin-role-templates.ts`, `lib/auth/admin.ts`,
`features/admin/two-factor-actions.ts`.

## 1. Who calls the API

Only the Next.js server calls the API. The browser posts forms to Next.js
server actions; server actions call `lib/api`, which calls
`lib/api/client.ts`, the one place that does HTTP. This means:

- The session token never reaches browser JavaScript and is never in `localStorage`.
- CORS is not needed for the admin API (only server-to-server). Keep it closed.
- CSRF is handled by Next.js server actions (same-origin, POST, action ids). If the browser ever calls the API directly, CSRF protection becomes a backend task (OPEN QUESTION, not needed today).

## 2. Tokens and sessions

| Step | Behaviour |
| --- | --- |
| Sign in | `POST /auth/login { email, password }` → `{ token, user }`. Next.js stores `token` in its own cookie `stayverz_session`: HttpOnly, `Secure` in production, `SameSite=Lax`, path `/`, 7 days. |
| Every request | `Authorization: Bearer <token>` from that cookie. |
| Expiry | On 401 Next.js calls `POST /auth/refresh` once with the current token; success replaces the cookie and retries; failure clears the cookie and shows sign-in. |
| Sign out | `POST /auth/logout`; the backend revokes the token. Next.js clears the cookie whatever the result. |
| Revocation | Suspending/blocking a user, disabling an admin, resetting an admin's 2FA, or changing a password revokes that person's sessions. The next request answers 401. |

Proposed token model (OPEN QUESTION for the Backend Team to confirm): an
opaque random session token (≥ 256 bits) stored hashed in `sessions`, idle
timeout from Settings → Security `sessionTimeoutMinutes` (staff), absolute
lifetime 7 days, rotated on refresh (old token revoked). If you prefer a
short-lived JWT access token plus a refresh token, the frontend needs one
change: keep the refresh token in a second HttpOnly cookie
(`config/session.ts`); tell the frontend team. Either way, revocation must
take effect on the next request (no long-lived self-contained tokens without
a revocation check).

**Never trust the request for identity or rights.** The actor, role and
permissions come from the session record. Fields like `role`, `permissions`
or `actor` in a body are ignored (or refused with 400).

## 3. Lockout and rate limits

- Sign-in: after 5 failed attempts for an account within 15 minutes, answer 423 `account_locked` for 15 minutes (same response whether the password was right). Also rate-limit per IP (10/min). Numbers are OPEN QUESTION; the SRS does not fix them.
- Two-step codes: 5 wrong codes lock code entry for 15 minutes (429 `two_factor_locked`, `lockedUntil` in `TwoFactorStatus`). The console already shows this.
- Password reset links: one per user per 5 minutes.
- Every failure is audited (`auth.login_failed`, `admin.two_factor_failed`).

## 4. Two-step verification (ADM-14)

- Method: TOTP (RFC 6238, SHA-1, 6 digits, 30 s step, ±1 step accepted). The secret is stored encrypted (application key from a secret manager), shown once during enrolment as `secret` and `otpauthUri`.
- `required` is true when Settings → Security `requireTwoFactor` is on, or the admin has enrolled.
- While `required` and the session is not verified, **every** `/admin/*` endpoint except `/admin/me`, `/admin/me/two-factor*` answers 403 `two_factor_required`. The console sends staff to `/admin-verify`, but the API is the guard.
- Verification is per session: a new sign-in needs a new code.
- Recovery: 8 single-use recovery codes (`ABCD-EFGH`) issued at enrolment and on `POST /admin/me/two-factor/recovery-codes` (needs a current code); stored hashed; `recoveryCodesLeft` returned. A recovery code is accepted by `/verify`.
- Lost device with no codes: a Super Admin calls `DELETE /admin/accounts/{id}/two-factor` (permission `users.two_factor_reset`, never on yourself). That removes the secret and the person's verified sessions; they enrol again at next sign-in.
- Disabling your own 2FA needs a current code and is refused while the platform requires it.

## 5. Roles

| Role | Who | Permissions |
| --- | --- | --- |
| `super_admin` | Platform owners | Every permission, always. Cannot be edited or disabled by an Admin. There must always be at least one active Super Admin. |
| `admin` | Staff | Exactly the permissions stored for the account (from a template plus overrides, or a custom list). Never a Super-Admin-only permission. |
| `host`, `co_host`, `guest` | Customers | No `/admin/*` access: 403 on every admin endpoint. |

The console's role templates (`config/admin-role-templates.ts`: operations,
support, trust & safety, finance, content, and the ones a Super Admin creates
in `/admin/admins/templates`) only pre-fill the editor. The backend stores and
checks the **effective permission list**, plus the template id and overrides
for display (`AdminAccount.templateId`, `overrides`).

## 6. Permissions

Defined in `config/admin-permissions.ts` (`ADMIN_PERMISSIONS`). The
`AdminPermission` enum in the OpenAPI file is generated from it.

| Permission | Kind | Grants | Super Admin only | Sensitive (reason ≥ 5 chars, audited sensitive) |
| --- | --- | --- | --- | --- |
| dashboard.view | view | Overview | | |
| users.view | view | User lists and profiles | | |
| users.create | create | Create user accounts | | |
| users.manage | edit | Edit profiles, status, co-hosts | | |
| users.verify | approve | Verification / KYC decisions | | |
| users.documents | sensitive | Open identity documents | | yes |
| users.password_reset | sensitive | Send reset links | | yes |
| users.two_factor_reset | sensitive | Reset an admin's 2FA | yes | yes |
| listings.view | view | Listings, availability, calendar | | |
| listings.create | create | Create listings for hosts | | |
| listings.manage | edit | Edit, visibility, availability, prices | | |
| listings.moderate | approve | Approve, reject, suspend, request changes | | |
| reservations.view | view | Reservations | | |
| reservations.create | create | Book for Guest (quote, create) | | |
| reservations.manage | edit | Reservation status | | |
| finance.view | view | Finance screens, ledger, payouts, refunds, holds | | |
| finance.manage | edit | Payout status, refunds, holds, payment records, approval close | | yes |
| finance.commission | edit | Commission and fee rates | | yes |
| finance.export | export | Finance exports | | yes |
| approvals.view | view | Approval queue and processes | | yes |
| approvals.act | approve | Create and act on approvals | | yes |
| approvals.configure | edit | Approval process steps | yes | yes |
| resolution.manage | edit | Resolution Centre | | yes |
| referrals.manage | edit | Referrals, wallets, loyalty, gift cards | | yes |
| providers.manage | edit | Providers, services, categories | | yes |
| reports.view | view | Reports page, host statement | | yes |
| reports.export | export | Report and audit exports | | yes |
| coupons.manage | edit | Coupons and offers | | |
| coupons.delete | delete | Delete coupons and offers | | |
| blog.manage | edit | Articles and taxonomy | | |
| blog.publish | approve | Publish, schedule, unpublish | | |
| blog.delete | delete | Delete articles | | |
| support.view | view | Tickets, conversation summaries, chat inbox | | |
| support.manage | edit | Ticket replies, notes, assignment; conversation moderation | | |
| chat.private | sensitive | Read private messages, intervene, reply as Stayverz Support | | yes |
| settings.view | view | Settings, languages, listing setup | | |
| settings.manage | edit | Settings sections (non-critical), listing setup, translations | | |
| settings.critical | edit | Security settings, theme, languages enable/default | yes | yes |
| admins.manage | edit | Admin accounts, templates, activity | yes | yes |
| audit.view | view | Audit log | | |

Rules the backend enforces:

1. Every protected endpoint checks its permission (named on each endpoint in the specification) on every request. Hidden buttons are not security.
2. Super-Admin-only permissions can never be granted to an `admin`: 422 `super_admin_only` on invite, permissions or access changes.
3. An admin cannot change their own permissions, status or 2FA reset, and cannot change a Super Admin.
4. Permission changes take effect on the next request (read permissions per request or invalidate a cache on change).
5. Endpoints with "depends" permissions: `PUT /admin/settings/{section}` (security → settings.critical, commission → finance.commission, others → settings.manage) and `POST /admin/exports` (finance_* → finance.export, others → reports.export).
6. Data-level rules: message bodies and previews only with chat.private; document URLs only through the access endpoint; lists never include rows from modules the caller cannot view (global search drops groups).
7. Every refusal is audited as `access.denied` with the permission and the endpoint (TC-ADM-06). The console logs refusals it sees itself only in mock mode; in API mode the backend logs them.

## 7. Separation of duties and approvals

- The initiator of an approval request can never act on it (recommend, approve, reject, send back) or close it: 403 `separation_of_duties`.
- One person cannot approve two steps of the same request.
- A step with `approverRole: super_admin` refuses Admins: 403 `step_role`.
- Steps are copied into the request when it is created; configuration changes affect new requests only.
- Each action is recorded (actor, time, step, comment) and is unique per step (409 `already_acted`); use a row lock on the request.
- Thresholds (`minAmount`) decide which steps apply; a resubmitted request recomputes them.
- Closing (recording payment) needs finance.manage and is refused for the initiator.
- OPEN QUESTION: should the person who decided a damage claim be barred from approving the resulting `damage_payout`? The SRS does not say; the frontend does not block it.

## 8. Reasons and audit

Every admin mutation sends `reason`. Sensitive actions (table above, plus
those marked "Reason: required" in the specification) need at least 5
characters. The backend writes one append-only audit entry per mutation (and
per record for bulk actions) with: actor id, name and role; action;
target type, id and label; field diffs (`changes`); reason; sensitive flag;
`onBehalfOf` when staff act on a host's resource; outcome (`denied`,
`failed`, or completed); IP address and user agent (add to the record; the
current `AuditEntry` DTO does not show them yet); request id. No endpoint
edits or deletes audit entries. Sensitive reads (documents, private
conversations, exports, downloads) are audited too.
