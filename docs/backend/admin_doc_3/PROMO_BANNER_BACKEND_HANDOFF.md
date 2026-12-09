# Promo banners — backend handoff (Package 3)

## What exists in the frontend

- Console screens: banner list (search, status tabs, language/placement/campaign filters, sort, pagination, bulk publish/unpublish/archive), banner editor (content, images, live desktop and mobile preview, placements, schedule, priority, targeting, 30-day stats, publish/unpublish/duplicate/archive), placements (read-only for Admins, editable for Super Admins), analytics (date range, placement and campaign filters, totals, daily chart, breakdowns).
- Public renderer mounted on `/stays/{district}`, `/categories/{category}` and `/rooms/{slug}`.
- Tracking relay `POST /promo/events`.
- Permissions, role templates, audit events, i18n (English and Bangla).

## What is mock-only

- All data lives in the development store (`mocks/promo`), persisted to the local snapshot used by the rest of the mock console. Nothing is sent to a server.
- Analytics history before today is generated seed data.
- Image upload in mock mode uses the Package 2 development media store. **In API mode uploads go to `POST /admin/cms/media`; no upload is simulated.**
- `services/http/promo.ts` is written against this specification but has not been run against a real backend.

## What the backend must build

1. Tables in `PROMO_BANNER_DATABASE_DESIGN.md`, with the seven seed placements.
2. The 16 endpoints in `PROMO_BANNER_API_SPECIFICATION.md`, with the permission checks in `PROMO_BANNER_AUTH_AND_RBAC.md`.
3. Validation identical to `lib/promo/validate.ts` (field limits, CTA URL rule, slug rules, date order, image references, placement key pattern).
4. Derived status on read (`scheduled`, `expired`) from the stored state and dates.
5. Optimistic concurrency on banner updates (`baseVersion` → 409 `stale_version`).
6. Media references: resolve image URL and size from `content_media`, maintain `content_media_usages` rows.
7. Public slot query with ordering, `maxActive` cap, locale, audience and location filters, and cache headers.
8. Event ingestion with de-duplication, rate limiting and daily aggregation (`PROMO_BANNER_ANALYTICS.md`).
9. Audit entries for every mutation (placement changes marked sensitive).
10. Call the frontend revalidation hook (Package 2 Q1) after changes made outside the console, with tags `public-promos` and `public-promos-{key}`.
11. Apply the permission migration (`coupons.manage` holders get the three promo permissions).

## Not in scope

- Personalised (signed-in) targeting on cached pages; see open questions.
- A/B testing, frequency capping per user, conversion attribution beyond clicks.
