# Promo banners — test cases (Package 3)

IDs are stable so QA can report against them. "Admin" = staff with the default Admin permissions; "SA" = Super Admin.

## Banners

| ID | Case | Expected |
|---|---|---|
| PB-01 | Admin creates a banner with internal name only | 201, state `draft`, version 1, audit `promo.created` |
| PB-02 | Create with empty internal name | 422, `fieldErrors.internalName = required` |
| PB-03 | `ctaUrl = "javascript:alert(1)"` / `http://x` / `//evil.test` | 422 `url` |
| PB-04 | `ctaLabel` set, `ctaUrl` empty | 422 `ctaUrl = required` |
| PB-05 | `endsAt` before `startsAt` | 422 `dateOrder` |
| PB-06 | `desktopImage.url` is a `data:` URL | 422 `image` |
| PB-07 | Image without title and without alt | 422 `alt = required` |
| PB-08 | `priority = 101` | 422 `range` |
| PB-09 | `location = "Cox's Bazar"` | 422 `slug` |
| PB-10 | Update with old `baseVersion` | 409 `stale_version` |
| PB-11 | Update an archived banner | 409 `archived` |
| PB-12 | Remove the image from a live banner and save | 422 `image_required` |
| PB-13 | Duplicate | New id, draft, "(copy)", dates cleared, audit `promo.duplicated` |
| PB-14 | Publish without image / without placement | 422 `image_required` / `placement_required` |
| PB-15 | Publish with future `startsAt` | state `published`, status `scheduled`; not in public slot until start |
| PB-16 | Published banner after `endsAt` | status `expired`; not in public slot |
| PB-17 | Archive without reason | 422 `reason_required` |
| PB-18 | Unpublish an archived banner | state `draft` (restored) |
| PB-19 | Bulk publish [valid, no image, archived, missing] | Per row: ok, `no_image`, `wrong_status`, `not_found` |
| PB-20 | List with `status=scheduled` | Only published banners with future start |
| PB-21 | List `role=destination_pages,listing_details` | Banners in either placement |
| PB-22 | Staff with `promos.view` only calls create / publish | 403 |

## Placements

| ID | Case | Expected |
|---|---|---|
| PL-01 | Admin (no `promos.placements`) updates a placement | 403 |
| PL-02 | SA creates `search_map` | 201, audit `placement.created` (sensitive) |
| PL-03 | SA creates a duplicate key | 409 `key_taken` |
| PL-04 | Key `Home-Hero` | 422 `slug` |
| PL-05 | No devices | 422 `devices = required` |
| PL-06 | Change key / deactivate while live banners use it | 422 `key_in_use` |
| PL-07 | Missing reason | 422 `reason_required` |

## Public delivery

| ID | Case | Expected |
|---|---|---|
| PD-01 | Unknown or inactive key | 404 |
| PD-02 | Active key, nothing live | 200, `banners: []` |
| PD-03 | 3 live banners, `maxActive = 1` | Highest priority only |
| PD-04 | Same priority | Lower `displayOrder` first, then id |
| PD-05 | `locale=bn` | Only Bangla banners |
| PD-06 | Banner with `location = coxs-bazar`, request `location=dhaka` | Not returned |
| PD-07 | Banner audience `hosts`, request `signed_out` | Not returned |
| PD-08 | Response contains no internal name, priority or staff fields | Pass |
| PD-09 | Cache headers | `public, s-maxage=60, stale-while-revalidate=300` |

## Tracking and analytics

| ID | Case | Expected |
|---|---|---|
| AN-01 | Same impression twice in one session within 30 min | Counted once |
| AN-02 | Same impression from two sessions | Counted twice |
| AN-03 | 21 events in one request | First 20 processed |
| AN-04 | Unknown banner id | Ignored, still 204 at the relay |
| AN-05 | Relay request from another origin | 403 |
| AN-06 | Malformed JSON | 400 |
| AN-07 | Analytics `from` after `to`, or range > 366 days | 422 `range` |
| AN-08 | CTR with zero impressions | 0 |
| AN-09 | Daily series | One row per day, zero-filled |

## End to end (console + public site)

| ID | Case | Expected |
|---|---|---|
| E2E-01 | Edit a live banner's title | Public page shows new title immediately (tag revalidated) |
| E2E-02 | Unpublish | Slot disappears; no empty box, no layout shift |
| E2E-03 | Phone width | Mobile image (or desktop image cropped) at the mobile ratio |
| E2E-04 | Rotation placement with 2 live banners | Rotates; pauses on hover; no auto-rotation with reduced motion |
| E2E-05 | Scroll banner into view for 1 s | One impression in analytics |
| E2E-06 | Click banner | One click; navigation not delayed |
| E2E-07 | Admin without `media.manage` | Editor explains images cannot be uploaded |
