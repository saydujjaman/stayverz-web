# Stayverz Backend Documentation — Package 3: Promo Banners and Placements

**This is Documentation Package 3.** Package 1 (`docs/backend/admin/`) and Package 2 (`docs/backend/admin_doc_2/`) are **unchanged**. Package 3 covers the promo banner module the Admin and Super Admin console added under **Marketing → Promo Banners**:

- Banner management: create, edit, duplicate, preview, publish, unpublish, archive, bulk actions, search, filters, sort, pagination.
- Placement slots (homepage hero, homepage promo, homepage featured offers, search top, search inline, listing details, category/destination pages), defined by Super Admins.
- Public delivery: live banners per placement, cached, with no layout shift.
- Analytics: impressions, clicks and CTR by banner, placement, campaign and day, with de-duplication.

Package 3 **extends** Packages 1 and 2. Banner images come from the Package 2 media library; auth, envelope, errors, audit log and pagination follow Package 1.

## What to read first in the earlier packages

| Topic | Document |
|---|---|
| Sign-in, tokens, staff 2FA, permission model | Package 1 `ADMIN_AUTH_AND_RBAC.md` |
| URL conventions, envelope, errors, `reason`, idempotency | Package 1 `ADMIN_API_SPECIFICATION.md` (Conventions) |
| Audit log table and event shape | Package 1 `ADMIN_DATABASE_DESIGN.md` (`admin_audit_log`) |
| Lists, filters, pagination | Package 1 `ADMIN_FILTERING_AND_PAGINATION.md` |
| Image upload, `content_media`, CDN delivery | Package 2 `CMS_MEDIA_MANAGEMENT.md` |
| Frontend cache revalidation hook (proposed) | Package 2 `CMS_OPEN_QUESTIONS.md` Q1 |

## Package 3 files

| File | Purpose |
|---|---|
| `PROMO_BANNER_API_SPECIFICATION.md` | Every endpoint: auth, permission, query, body, response, rules, errors, audit, examples. *Generated.* |
| `PROMO_BANNER_API_CATALOG.md` | One-line index of the 16 endpoints. *Generated.* |
| `PROMO_BANNER_OPENAPI.yaml` | OpenAPI 3.1, schemas from the TypeScript DTOs. *Generated.* |
| `PROMO_BANNER_POSTMAN_COLLECTION.json` | Postman collection. *Generated.* |
| `PROMO_BANNER_DATABASE_DESIGN.md` | Tables, indexes, constraints, retention. |
| `PROMO_BANNER_AUTH_AND_RBAC.md` | 4 permissions, Super Admin-only placements, role templates, enforcement. |
| `PROMO_BANNER_MEDIA_AND_DELIVERY.md` | Image rules, the public slot contract, caching, rendering without layout shift. |
| `PROMO_BANNER_ANALYTICS.md` | Event model, de-duplication, aggregation, CTR, privacy. |
| `PROMO_BANNER_INTEGRATION_GUIDE.md` | How the frontend calls the API, mock vs api mode, where slots are mounted. |
| `PROMO_BANNER_BACKEND_HANDOFF.md` | What exists, what is mock-only, what the backend must build. |
| `PROMO_BANNER_TEST_CASES.md` | API and end-to-end test cases. |
| `PROMO_BANNER_OPEN_QUESTIONS.md` | Decisions the backend and product owners still need to make. |

The four generated files come from `scripts/promo-api-docs/` (`npm run docs:promo-api`), which reads `types/promo.ts` and the endpoint catalogue. Regenerate them after changing either; do not edit them by hand.

## Status

Every endpoint here is **PROPOSED**. The console runs against an in-memory mock (`services/mock/promo.ts`) in development. In `api` mode it calls these endpoints through `services/http/promo.ts`, which has not been tested against a real backend.
