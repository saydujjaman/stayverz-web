# Conceptual data model (Admin and Super Admin)

Status: PROPOSED and conceptual. It lists the entities, relationships and
constraints the Admin API needs. Table names, the database engine and the ORM
are the Backend Team's decision; nothing here assumes an existing schema.
Field lists follow the DTOs in `types/admin.ts` and `types/admin-ops.ts`
(see `components.schemas` in [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml)); only
keys, relationships and storage concerns are repeated here.

Conventions: primary keys are opaque, stable ids (UUID or ULID). `created_at`,
`updated_at` on every table. Money in integer minor units (paisa) with a
`currency` column (`BDT`). Business dates as `date` (Asia/Dhaka), timestamps
as `timestamptz`. Soft delete = `deleted_at` (rows stay for history and
foreign keys).

## 1. Identity and access

| Entity | Key fields | Relationships | Constraints and indexes | Soft delete |
| --- | --- | --- | --- | --- |
| users | id, role (host, co_host, guest), name, email, phone, city, address, status (active, invited, blocked, suspended), verification (unverified, pending, verified, rejected), avatar_url, admin_notes, joined_at, last_active_at | 1–n identity_documents, listings (host), reservations (guest) | unique lower(email); unique phone (normalised +8801…); index (role, status), (verification), (joined_at); trigram on name/email/phone | yes |
| identity_documents | id, user_id, kind, file_id, status, reviewed_by, reviewed_at | users, files | index (user_id) | no (keep for KYC history) |
| cohost_links | id, host_id, cohost_id, scope (full, calendar, messages), created_by | users ×2; 0–n cohost_link_listings | unique (host_id, cohost_id); check host is role host, co-host role co_host | removed links kept with `removed_at` |
| cohost_link_listings | link_id, listing_id | cohost_links, listings | pk (link_id, listing_id); listing must belong to the host | no |
| admin_accounts | id, user_id or own email/name, role (admin, super_admin), status (active, disabled), template_id, invited_by | 1–n admin_permissions, 0–1 admin_two_factor | unique email; at least one active super_admin (enforced in service) | disabled, never deleted |
| admin_permissions | admin_id, permission | admin_accounts | pk (admin_id, permission); permission ∈ AdminPermission; never a Super-Admin-only permission for role admin | no |
| admin_permission_overrides | admin_id, permission, kind (granted, revoked) | admin_accounts | pk (admin_id, permission) | no |
| admin_role_templates | id, name, description, permissions[], active, created_by | 0–n admin_accounts | unique name | retired via active=false |
| admin_two_factor | admin_id, secret_encrypted, enrolled_at, pending_secret_encrypted, failed_count, locked_until | admin_accounts; 0–n recovery_codes | pk admin_id | no |
| recovery_codes | id, admin_id, code_hash, used_at | admin_two_factor | index (admin_id) | no |
| sessions | id, user_id, token_hash, created_at, last_seen_at, expires_at, revoked_at, two_factor_verified_at, ip, user_agent | users | unique token_hash; index (user_id, revoked_at) | no |
| auth_attempts | id, email, ip, success, at | | index (email, at), (ip, at); retention 90 days | no |
| invites, password_resets | id, user_id, token_hash, expires_at, used_at | users | unique token_hash | no |

## 2. Listings, availability and calendar

| Entity | Key fields | Relationships | Constraints and indexes |
| --- | --- | --- | --- |
| listings | id, host_id, title, city, area, category, nightly_price, weekend_price, cleaning_fee, guests, bedrooms, beds, baths, min_nights, instant_book, description, status (draft, pending, approved, rejected, suspended), visibility (listed, unlisted), status_reason, last_edited_by, config_version | users (host); 1–n listing_photos, listing_nights | index (status), (host_id), (city, area), (updated_at); trigram on title |
| listing_photos | id, listing_id, file_id, caption, position | listings, files | unique (listing_id, position) |
| listing_nights | listing_id, date, blocked, custom_price, reservation_id (nullable), sold_price | listings, reservations | **pk (listing_id, date)**; at most one reservation per night (this primary key is the double-booking guard) |
| listing_config_versions | version, document (json), created_by, created_at | | current = max(version); drafts store the version they started with |

Availability model: a reservation holds its nights by writing
`reservation_id` on each `listing_nights` row (rows created on demand). Book,
block and price updates run in one transaction that locks the rows
(`SELECT … FOR UPDATE` on `(listing_id, date)` for the range) and re-checks.
An alternative is a `reservations` exclusion constraint on
`daterange(check_in, check_out)` per listing for non-cancelled statuses
(PostgreSQL `EXCLUDE USING gist`); either is acceptable, both prevent
double booking under concurrency.

## 3. Reservations and payments

| Entity | Key fields | Relationships | Constraints and indexes |
| --- | --- | --- | --- |
| reservations | id, code, listing_id, host_id, guest_id, check_in, check_out, adults, children, status (pending, confirmed, completed, cancelled, declined), payment_status (pending, paid, failed, refunded, partially_refunded), price snapshot (nightly lines, cleaning, extra guest, discount, service fee, service fee rate, total, commission, host payout), created_by (staff id, nullable), created_reason, special_requests, coupon_id | listings, users ×2, coupons | unique code; index (status, check_in), (host_id), (guest_id), (listing_id, check_in); check check_out > check_in |
| payment_events | id, reservation_id, status, method, amount, recorded_by, reference, at | reservations | index (reservation_id, at); append-only |
| refunds | id, reservation_id, amount, cancellation_charge, status (requested, approved, rejected, processed), reason, decided_by, decided_at | reservations | index (status, requested_at) |

The price snapshot is written when the reservation is created and never
recomputed: commission and fee rates changed later apply to new bookings only.

## 4. Ledger, payouts and finance

| Entity | Key fields | Relationships | Constraints and indexes |
| --- | --- | --- | --- |
| ledger_entries | id, reference, type (booking_payment, refund, payout, cancellation_charge, adjustment, claim_payout), status (succeeded, pending, failed, reversed), amount, commission, net (platform share), method, host_id, guest_id, reservation_id, approval_id, claim_id, created_by, created_at | reservations, payouts, approval_requests, claims | **append-only**; corrections are reversing entries; unique reference; index (type, status, created_at), (host_id, created_at), (reservation_id) |
| payouts | id, host_id, amount, scheduled_for, status (pending, processing, completed, failed), method, account (masked), reservation_ids, approval_id, paid_reference | users, reservations, approval_requests | index (status, scheduled_for), (host_id); payee is always the primary host (APR-06) |
| payout_holds | host_id, reason, placed_by, placed_at, released_by, released_at | users | one active hold per host (partial unique index where released_at is null) |
| commission_settings_history | id, host_commission_rate, guest_service_fee_rate, cancellation_charge_rate, payout_delay_days, changed_by, effective_from | | latest row is current |

Financial integrity rules:
- Every money-changing operation (payment recorded, refund decided or processed, payout closed, claim payout, wallet credit) writes its ledger lines in the **same transaction** as the state change, with an `Idempotency-Key` stored for 24 h.
- Ledger rows are never updated except `status` transitions recorded as new events; amounts are never edited.
- Reports and the finance overview are computed from the ledger and reservation snapshots, not from mutable totals.
- Escrow (holding guest money until check-in + payout delay) is a payment-gateway and ledger concern: OPEN QUESTION on gateway and escrow accounts; the console has no escrow screens.
- Chargebacks: no screens or DTOs yet (OPEN QUESTION); model as a ledger type `chargeback` when added.

## 5. Approvals

| Entity | Key fields | Relationships | Constraints |
| --- | --- | --- | --- |
| approval_processes | id (host_payout, refund, damage_payout, referral_cashout, adjustment), name, updated_by | 1–n approval_process_steps | |
| approval_process_steps | process_id, position, name, approver_role (admin, super_admin), min_amount, actions[] | approval_processes | 1–6 per process; actions include approve |
| approval_requests | id, code, process_id, title, amount, payee_id, subject_type, subject_id, initiator_id, status (pending, sent_back, approved, rejected, closed), step_index, payment record (method, reference, note, recorded_by, recorded_at) | users, payouts or claims or referrals | unique code; partial unique (subject_type, subject_id) where status in (pending, sent_back) |
| approval_request_steps | request_id, position, copy of the step | approval_requests | snapshot at creation (and at resubmit) |
| approval_events | id, request_id, step_position, actor_id, action (recommend, approve, send_back, reject, resubmit, close), comment, at | approval_requests | unique (request_id, step_position, actor_id, action); append-only |

## 6. Resolution Centre

| Entity | Key fields | Relationships |
| --- | --- | --- |
| claims | id, code, kind (damage, money_request, complaint), status (awaiting_guest, escalated, under_review, approved, partially_approved, rejected, closed), reservation_id, host_id, guest_id, listing_id, requested_amount, approved_amount, payer (guest, fund, none), filed_at, guest_respond_by, decide_by, decided_by, approval_id | reservations, users, approval_requests |
| claim_evidence | id, claim_id, file_id, uploaded_by, kind | claims, files (signed URLs only) |
| claim_notes | id, claim_id, author_id, body, internal | claims |
| guest_responses | claim_id, body, evidence, at | claims |

The damage fund limit (DMG-01) is computed from the commission earned on the
property's completed reservations (OPEN QUESTION: lifetime or a period).
Decisions above the limit create a `damage_payout` approval request.

## 7. Support and chat

| Entity | Key fields | Relationships | Indexes |
| --- | --- | --- | --- |
| support_tickets | id, number, subject, category, status, priority, requester_id, assignee_id, reservation_id | users | (status, priority, updated_at), (assignee_id) |
| ticket_messages | id, ticket_id, author_id, body, internal, at | support_tickets | (ticket_id, at) |
| conversations | id, kind (booking, host_support, guest_support, provider_support), host_id, guest_id, provider_id, listing_id, reservation_id, status (active, flagged, archived), flags[], messaging_suspended, intervention, last_message_at | users, listings, reservations | (status, last_message_at), (host_id), (guest_id); GIN on flags |
| conversation_messages | id, conversation_id, sender (host, guest, provider, support, system), sender_user_id, body, attachments, internal, hidden, hidden_by, at | conversations, files | (conversation_id, at); originals retained when hidden |
| conversation_reads | conversation_id, user_id, last_read_at | | pk (conversation_id, user_id) |

## 8. Coupons, offers, referrals, wallets

| Entity | Key fields | Constraints |
| --- | --- | --- |
| coupons | id, code, description, type (percent, fixed), value, max_discount, min_booking_amount, starts_at, expires_at, usage_limit, per_user_limit, first_booking_only, restrictions (listing, category, host ids), active | unique upper(code) among non-deleted; soft delete |
| coupon_redemptions | id, coupon_id, reservation_id, guest_id, discount, at | unique (coupon_id, reservation_id); count per guest for per-user limit (checked in the booking transaction) |
| offers | id, title, description, banner_url, discount_type, discount_value, audience, listing_ids, categories, starts_at, ends_at, featured, enabled | soft delete |
| referral_codes | user_id, code, created_at | pk user_id; unique code; never changes |
| referral_rules + referral_rule_versions | direction (guest_guest, guest_host, host_guest, host_host), referrer and referee reward specs, min_booking, campaign_start/end, validity_days, max_rewards_per_referrer, cap_per_referee, reward_expiry_days, enabled | a referral stores the rule version it was attributed under |
| referrals | id, code, direction, referrer_id, referee_id, status (pending, flagged, approved, credited, rejected, withdrawn), signals (phone, device, payment matches), qualifying_reservation_id, rule_version, events | **unique referee_id** (one attribution per user); check referrer ≠ referee |
| wallets | user_id | one per user |
| wallet_entries | id, user_id, kind (referral, travel_credit, loyalty, refund, gift_card, adjustment, …), amount (signed), expires_at, source_type, source_id, created_by, at | **append-only ledger**; balance = sum of unexpired entries; never below zero (check in the same transaction with a row lock on the wallet) |
| loyalty_settings | earn_rate, point_value, expiry_months, cap, updated_by | single row with history |
| gift_cards | id, code, amount, balance, status (active, disabled, redeemed, expired), expires_at, issued_to_id, issued_by | unique code (server-generated, unguessable) |

Referral reward lifecycle (backend only; the console can approve, reject,
withdraw or adjust but never computes or authorises a reward on its own):

1. Registration with a code → `referrals` row `pending` (attribution rules: code exists, not self, user not already referred). Signals collected.
2. The referee's **first paid booking** that meets the rule (`enabled`, `minBooking`, inside `campaignStart`–`campaignEnd`, within `validityDays` of attribution, referrer under `maxRewardsPerReferrer`) triggers the evaluation, inside the same transaction as the payment status change to `paid`.
3. Fraud signals (same phone, device, payment instrument, NID) → `flagged` for review; otherwise `approved` → wallet credits for referrer and referee (capped by `capPerReferee`, expiring after `rewardExpiryDays`) → `credited`.
4. Review: `cleared` continues step 3; `void` → `rejected`.
5. Cancellation or refund of the qualifying booking → OPEN QUESTION: automatic withdrawal (REF-04 says reverse on cancellation; timing relative to vesting is not defined).

## 9. Providers and services

| Entity | Key fields | Constraints |
| --- | --- | --- |
| providers | id, name, email, phone, area, status (pending, verified, rejected, suspended), category_ids, documents (file ids), applied_at | unique email |
| service_categories | id, kind (assistance, experience), name, name_bn, enabled | unique (kind, name) |
| services | id, provider_id, category_id, kind, title, price, days (0–6), status (pending, approved, rejected, suspended) | approve only when provider verified; provider suspension cascades |

## 10. Content, settings, languages

| Entity | Key fields | Constraints |
| --- | --- | --- |
| blog_posts | id, locale (en, bn), translation_key, title, slug, excerpt, content (safe Markdown), featured_image, category_id, tags, author_id, related_ids, seo (json), status (draft, scheduled, published), publish_at, published_at | unique (locale, slug) among non-deleted; index (status, publish_at); soft delete |
| blog_categories, blog_authors | id, slug, name {en, bn}; id, name, bio | unique slug |
| platform_settings + platform_settings_history | section, values (json), version, updated_by | history row per change with old and new values (SET-04) |
| languages | code, name, enabled, is_default, public_seo (always false except en, bn) | exactly one default |
| translations | language_code, key, text, updated_by | pk (language_code, key) |

## 11. Audit, exports and files

| Entity | Key fields | Constraints |
| --- | --- | --- |
| audit_entries | id, at, actor_id, actor_name, actor_role, action, target_type, target_id, target_label, on_behalf_of_id, reason, sensitive, changes (json diffs), outcome (completed, denied, failed), ip, user_agent, request_id | **append-only** (no UPDATE/DELETE grants for the app user); index (at), (actor_id, at), (target_type, target_id), (on_behalf_of_id), (sensitive, at); partition by month when large; retention OPEN QUESTION (SRS does not fix it) |
| export_jobs | id, requested_by, resource, format, filters (json), status (queued, processing, ready, failed, expired), row_count, file_id, file_name, size_bytes, error_code, error_message, created_at, completed_at, expires_at | index (requested_by, created_at), (status); see [ADMIN_EXPORT_SYSTEM.md](ADMIN_EXPORT_SYSTEM.md) |
| files | id, storage_key, content_type, size_bytes, owner_type, owner_id, checksum, created_by | private bucket; served only through short-lived signed URLs; never public |
| notifications | id, user_id, kind, title, body, href, read_at | used by listing moderation, payouts, claims |
| realtime_tickets | ticket_hash, user_id, role, expires_at, used_at | single use, 60 s |

## 12. Relationship overview

```
users ─┬─< listings ─< listing_nights >─ reservations >─ users (guest)
       ├─< cohost_links >─< cohost_link_listings >─ listings
       ├─< identity_documents ─ files
       ├─< payouts ─< ledger_entries >─ reservations
       ├─< referrals (referrer / referee, unique referee)
       ├─< wallet_entries
       └─< sessions
admin_accounts ─< admin_permissions, admin_permission_overrides, admin_two_factor ─< recovery_codes
approval_processes ─< approval_process_steps
approval_requests ─< approval_request_steps, approval_events ; subject → payouts | claims | referrals
claims ─< claim_evidence, claim_notes ; claims ─ approval_requests (damage_payout)
conversations ─< conversation_messages, conversation_reads
coupons ─< coupon_redemptions >─ reservations
export_jobs ─ files ; audit_entries (every mutation, every sensitive read)
```

## 13. Consistency checklist

- Booking, block, price and status changes on nights: one transaction, row locks on the nights, re-check inside the lock.
- Money: ledger lines in the same transaction as the state change; idempotency keys on every money endpoint; no edits to posted amounts.
- Wallets: append-only entries; balance check under a wallet row lock; never below zero.
- Approvals: row lock on the request for every action; unique action per step and actor; subject has at most one open request.
- Referrals: unique referee; reward evaluation once per referral (status transition guarded).
- Settings and listing config: version column, `If-Match` for optimistic concurrency.
- Audit: written in the same transaction as the change (or via an outbox that cannot lose entries).
