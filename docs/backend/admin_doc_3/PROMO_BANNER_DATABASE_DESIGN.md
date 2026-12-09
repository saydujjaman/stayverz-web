# Promo banners — database design (Package 3)

PostgreSQL naming as in Package 1 (`snake_case`, `timestamptz`, text ids with a prefix). All tables are new.

## promo_placements

Named slots on the public site. Seeded with the seven keys below; Super Admins add or change rows.

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | `plc_…` |
| `key` | text UNIQUE NOT NULL | `^[a-z][a-z0-9_]{2,47}$`; the frontend uses it. |
| `name` | text NOT NULL | ≤80 |
| `description` | text NOT NULL DEFAULT '' | ≤300 |
| `location` | text NOT NULL DEFAULT '' | Human description, ≤120 |
| `devices` | text[] NOT NULL | Subset of `{desktop,mobile}`, at least one (CHECK). |
| `desktop_width`, `desktop_height` | int NOT NULL | 100–4000 × 50–3000 |
| `mobile_width`, `mobile_height` | int NOT NULL | 100–2000 × 50–2000 |
| `max_active` | smallint NOT NULL DEFAULT 1 | 1–10 |
| `mode` | text NOT NULL DEFAULT 'priority' | `priority` \| `rotation` |
| `rotation_seconds` | smallint NOT NULL DEFAULT 6 | 3–60 |
| `active` | boolean NOT NULL DEFAULT true | |
| `updated_at`, `updated_by` | timestamptz, text FK staff | |

Seed keys: `homepage_hero`, `homepage_promo`, `homepage_offers`, `search_top`, `search_inline`, `listing_details`, `destination_pages` (sizes in `mocks/promo/seed.ts`).

`live_count` in the API is computed (count of live banners joined through `promo_banner_placements`), not stored.

## promo_banners

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | `pb_…` |
| `internal_name` | text NOT NULL | ≤120 |
| `title`, `subtitle`, `alt` | text NOT NULL DEFAULT '' | ≤120, ≤200, ≤200 |
| `desktop_media_id`, `mobile_media_id` | text FK `content_media` NULL | `ON DELETE RESTRICT`; see media usage below. |
| `cta_label`, `cta_url` | text NOT NULL DEFAULT '' | ≤40, ≤500 |
| `locale` | text NOT NULL | `en` \| `bn` |
| `starts_at`, `ends_at` | timestamptz NULL | CHECK `ends_at > starts_at` when both set. |
| `priority` | smallint NOT NULL DEFAULT 50 | 0–100 |
| `display_order` | int NOT NULL DEFAULT 0 | 0–9999 |
| `audience` | text NOT NULL DEFAULT 'everyone' | `everyone`, `guests`, `hosts`, `signed_out`, `new_guests` |
| `location` | text NOT NULL DEFAULT '' | district slug or empty |
| `campaign` | text NOT NULL DEFAULT '' | lowercase slug ≤60 |
| `state` | text NOT NULL DEFAULT 'draft' | `draft` \| `published` \| `archived` (stored). `scheduled`/`expired` are derived. |
| `version` | int NOT NULL DEFAULT 1 | Optimistic concurrency. |
| `created_at`, `updated_at` | timestamptz | |
| `updated_by`, `published_by` | text FK staff NULL | |
| `published_at` | timestamptz NULL | |

The API returns images as `{ mediaId, url, width, height }`, joined from `content_media` (url = CDN URL with its `?v=` cache-buster).

Indexes:

- `(state, starts_at, ends_at)` for the public live query.
- `(campaign)` WHERE `campaign <> ''`.
- `(updated_at DESC)` for the list.
- Trigram index on `internal_name`, `title` for `q`.

## promo_banner_placements

| Column | Type | Notes |
|---|---|---|
| `banner_id` | text FK `promo_banners` ON DELETE CASCADE | |
| `placement_key` | text FK `promo_placements.key` ON UPDATE CASCADE | |
| PK | (`banner_id`, `placement_key`) | |

Index `(placement_key, banner_id)` for the public slot query.

## promo_events (raw, short retention)

| Column | Type | Notes |
|---|---|---|
| `id` | bigserial PK | |
| `type` | text | `impression` \| `click` |
| `banner_id` | text | Not a FK (events for deleted banners are dropped at aggregation). |
| `placement_key` | text | |
| `session_id` | text | Random per browser tab; no user id, no IP. |
| `device`, `locale` | text | |
| `occurred_at` | timestamptz | Server time. |
| `dedupe_key` | text UNIQUE | `type|session|banner|placement|floor(epoch/1800)` |

Insert with `ON CONFLICT (dedupe_key) DO NOTHING`. Partition by day; drop partitions older than 30 days.

## promo_daily_stats (aggregate, kept)

| Column | Type | Notes |
|---|---|---|
| `date` | date | Asia/Dhaka calendar day. |
| `banner_id` | text | |
| `placement_key` | text | |
| `campaign` | text | Copied from the banner at event time, so later campaign edits do not rewrite history. |
| `impressions`, `clicks` | bigint NOT NULL DEFAULT 0 | |
| PK | (`date`, `banner_id`, `placement_key`) | |

Updated by an upsert on every accepted event (or by a minute-level rollup job; either is fine). Kept indefinitely; it is small.

## Media usage

Package 2 tracks usage in `content_media_usages` so referenced media cannot be deleted (409 `media_in_use`). Add rows with `entity = 'promo'` for `desktop_media_id` and `mobile_media_id` on create/update, and remove them when the banner changes image. Archived banners keep their usage rows (the banner can be restored).

## Audit

Every mutation writes to Package 1 `admin_audit_log` with target type `promo` or `placement`: `promo.created`, `promo.updated` (with changed fields), `promo.duplicated`, `promo.published`, `promo.unpublished`, `promo.archived`, `placement.created`, `placement.updated` (both marked sensitive).
