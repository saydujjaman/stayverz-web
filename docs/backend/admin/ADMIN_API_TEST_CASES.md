# Admin API test cases

For the Backend Team's automated tests (and manual runs with the Postman
collection). Ids are stable so they can be referenced from test code.
"Admin(X)" = an `admin` account holding only permission X. "SA" = Super Admin.
Every case also asserts the envelope shape and, for mutations, one audit entry.

## Authentication and sessions

| Id | Case | Expect |
| --- | --- | --- |
| AUTH-01 | Login with right credentials | 200 `{ token, user }`, session row created |
| AUTH-02 | Wrong password / unknown email | 401 `invalid_credentials`, identical message; `auth.login_failed` audited |
| AUTH-03 | 6th failed attempt in 15 min | 423 `account_locked`, even with the right password |
| AUTH-04 | Any endpoint without token | 401 `unauthenticated` |
| AUTH-05 | Refresh with a valid token | 200 new token; old token now 401 |
| AUTH-06 | Logout, then reuse token | 401 |
| AUTH-07 | Suspend a user / disable an admin, then call with their token | 401 |
| AUTH-08 | Body contains `role: "super_admin"` or `permissions` on any endpoint | Ignored or 400; never applied |

## Two-step verification

| Id | Case | Expect |
| --- | --- | --- |
| 2FA-01 | requireTwoFactor on, unverified session calls `/admin/users` | 403 `two_factor_required` |
| 2FA-02 | Unverified session calls `/admin/me/two-factor` | 200 with `verified: false` |
| 2FA-03 | Enroll twice before verifying | Same secret both times |
| 2FA-04 | Verify with current code (±30 s) | 200 `verified: true`; next admin call 200 |
| 2FA-05 | 5 wrong codes | 429 `two_factor_locked` with `lockedUntil`; right code also refused until then |
| 2FA-06 | Recovery code used twice | First 200, second 422 `invalid_code` |
| 2FA-07 | Disable while platform requires 2FA | 422 |
| 2FA-08 | SA resets admin's 2FA; admin's sessions | Revoked; next sign-in asks for enrolment |
| 2FA-09 | SA resets own 2FA | 403 |

## Authorisation (RBAC)

| Id | Case | Expect |
| --- | --- | --- |
| RBAC-01 | For every endpoint in the catalogue: Admin without its permission | 403 + `access.denied` audit entry (generate this test from ADMIN_OPENAPI.yaml `x-permission`) |
| RBAC-02 | Guest/host token on any `/admin/*` | 403 |
| RBAC-03 | Admin(admins.manage) cannot exist | Invite with admins.manage → 422 `super_admin_only` |
| RBAC-04 | Admin edits own permissions | 403 |
| RBAC-05 | Disable the last active SA | 409/403 refused |
| RBAC-06 | Inbox `preview=true` without chat.private | Previews null |
| RBAC-07 | Global search as Admin(users.view) | Only user hits |
| RBAC-08 | `PUT /admin/settings/security` as Admin(settings.manage) | 403 |
| RBAC-09 | Export finance_transactions as Admin(reports.export) | 403; as Admin(finance.export) 200 |
| RBAC-10 | Permission removed mid-session | Next request 403 |

## CRUD and validation (representative; repeat per module)

| Id | Case | Expect |
| --- | --- | --- |
| CRUD-01 | Create user with duplicate email (different case) | 409 `email_taken` |
| CRUD-02 | Create user with bad phone | 400 field `phone` |
| CRUD-03 | Update listing with nightlyPrice 100 | 400/422 field `nightlyPrice` |
| CRUD-04 | Approve listing with 1 photo | 422 `no_photos` |
| CRUD-05 | Suspend a pending listing | 409 `wrong_status` |
| CRUD-06 | Bulk approve 3 listings, one invalid | 200, 2 ok, 1 `ok: false` with error |
| CRUD-07 | Coupon code `ab` | 400 field `code` |
| CRUD-08 | Coupon expiresAt before startsAt | 400 field `expiresAt` |
| CRUD-09 | Blog post with duplicate slug in same locale | 409 `slug_taken`; same slug in other locale 200 |
| CRUD-10 | Blog content with `<script>` | 422 |
| CRUD-11 | Sensitive action with reason "ok" | 400 field `reason` |
| CRUD-12 | Get unknown id | 404 |
| CRUD-13 | Delete coupon, then list | Not listed; usage history still returned for reports |
| CRUD-14 | Listing config saved with stale `If-Match` | 409 `version_conflict` |

## Booking and inventory conflicts

| Id | Case | Expect |
| --- | --- | --- |
| BKG-01 | Two concurrent `for-guest` bookings, same listing, overlapping nights | Exactly one 200, the other 409 `booking:unavailable`; nights hold one reservation |
| BKG-02 | Book over a blocked night | 409 |
| BKG-03 | Block nights that include a booked night | Booked night skipped; all booked → 409 |
| BKG-04 | Quote then create | Same total, commission and host payout |
| BKG-05 | Retry create with same Idempotency-Key | Same reservation returned, no duplicate |
| BKG-06 | Same key, different body | 409 `idempotency_mismatch` |
| BKG-07 | Check-out before check-in; too many guests; below min nights | 422 `booking:dates` / `too_many_guests` / `min_nights` |
| BKG-08 | Cancel confirmed reservation | Nights released; refund per policy; ledger lines written |
| BKG-09 | Custom price on a booked night | Night in `skipped`, sold price unchanged |
| BKG-10 | Calendar 14-day range of 63 nights | 400 |

## Financial

| Id | Case | Expect |
| --- | --- | --- |
| FIN-01 | Payment pending → paid | Payment event + ledger `booking_payment`; referral evaluation triggered once |
| FIN-02 | paid → paid again | 409 |
| FIN-03 | Overview totals | Equal to sums over ledger for the same period |
| FIN-04 | Payout status change while host on hold | 422 `payout_held` |
| FIN-05 | Refund decided twice concurrently | One 200, one 409 |
| FIN-06 | Commission change | Existing reservations keep old rates; new quote uses new rates |
| FIN-07 | Amounts serialisation | Two decimals max; stored in minor units; no float drift over 10,000 entries |
| FIN-08 | Wallet withdraw more than balance | 422 `insufficient_balance`; balance unchanged |
| FIN-09 | Gift card issued | Server-generated unique code; amount 100–100,000 |

## Approvals and separation of duties

| Id | Case | Expect |
| --- | --- | --- |
| APR-01 | Payout 60,000 with threshold 50,000 | Two steps (TC-APR-01) |
| APR-02 | Initiator approves own request | 403 `separation_of_duties`, audited denied |
| APR-03 | Same admin approves step 1 and step 2 | Second 403 |
| APR-04 | Admin acts on a super_admin step | 403 `step_role` |
| APR-05 | Two approvers act on the same step at once | One 200, one 409 |
| APR-06 | Send back without reason | 400 `reason` |
| APR-07 | Resubmit by non-initiator | 403 |
| APR-08 | Close by initiator | 403; by another finance.manage → payout paid, ledger written |
| APR-09 | Second open request for the same payout | 409 `subject_has_open_request` |
| APR-10 | Process configuration change | Existing requests keep their steps |
| DMG-01 | Fund decision above limit | Creates damage_payout approval; close claim → 409 until it is closed |

## Referrals

| Id | Case | Expect |
| --- | --- | --- |
| REF-01 | Attribute with own code | 422 `self_referral` |
| REF-02 | Attribute twice | 409 `already_referred` |
| REF-03 | First paid booking under minBooking | No reward |
| REF-04 | First qualifying paid booking | One reward per side, wallets credited once even under retries |
| REF-05 | Matching device signal | Status flagged, no credit until cleared |
| REF-06 | Frontend calls decision `approved` on an ineligible referral | 422; no credit |

## Exports

| Id | Case | Expect |
| --- | --- | --- |
| EXP-01 | Create PDF job for reservations with filters | 200 queued; file rows equal the list rows for the same filters |
| EXP-02 | Format not allowed (docx for audit) | 422 `format_not_supported` |
| EXP-03 | 4th concurrent job | 429 `too_many_exports` |
| EXP-04 | Another user's job id | 404 on status and download |
| EXP-05 | Download before ready | 409 `not_ready` |
| EXP-06 | Download after expiry | 410 |
| EXP-07 | Signed URL after 5 minutes | Storage refuses |
| EXP-08 | Permission removed, then download | 403 |
| EXP-09 | Cell `=HYPERLINK(...)` in a name | Written as text with leading `'` in CSV/XLSX |
| EXP-10 | XLSX types | Dates are date cells, amounts numeric, header frozen with auto-filter |
| EXP-11 | PDF | Header repeats, page numbers, filters printed, no clipped columns, Bangla renders |
| EXP-12 | Direct CSV over 10,000 rows | 422 `export_too_large` |
| EXP-13 | Every request and download | `export.requested` / `export.downloaded` audited sensitive |

## Filtering, sorting, pagination

| Id | Case | Expect |
| --- | --- | --- |
| FLT-01 | `status=pending,approved` | OR within the filter |
| FLT-02 | `status` + `hostId` | AND across filters |
| FLT-03 | `sort=password` | 400 |
| FLT-04 | `pageSize=1000` | 400 |
| FLT-05 | `from` after `to` | 400 |
| FLT-06 | Page beyond end | 200, empty items, real total |
| FLT-07 | Ties on sort field | Stable order across pages (by id) |
| FLT-08 | `q` with SQL/regex metacharacters | Treated as text |
| FLT-09 | Reservations `status=upcoming` | Confirmed or pending with check-in ≥ today (Asia/Dhaka) |
| FLT-10 | Audit `status=sensitive` | Only sensitive entries |

## Realtime

| Id | Case | Expect |
| --- | --- | --- |
| RT-01 | Ticket reused | Close 4401 |
| RT-02 | Ticket older than 60 s | Close 4401 |
| RT-03 | Guest ticket receives staff events | Never |
| RT-04 | `conversation:join` without an access record | `error` forbidden |
| RT-05 | Internal note | Not delivered to participants |
| RT-06 | Session revoked while connected | Connection closed |
