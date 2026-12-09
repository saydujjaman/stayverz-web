# Branding — backend handoff (Package 4)

What the Node.js backend needs to build so the console works in API mode. Contract: BRANDING_API_SPECIFICATION.md and BRANDING_OPENAPI.yaml (generated from `scripts/branding-api-docs/`).

## Build order

1. **Tables** from BRANDING_DATABASE_DESIGN.md (`branding_config`, `branding_revisions`, `brand_assets`), seeded with the Stayverz defaults (empty slots, default identity, version 1, no published revision).
2. **Permissions** `branding.view`, `branding.edit`, `branding.upload`, `branding.publish`, `branding.rollback` in the RBAC catalog, granted to Super Admin only by default (BRANDING_AUTH_AND_RBAC.md).
3. **Read endpoints:** `GET /admin/branding`, `GET /admin/branding/revisions`, `GET /admin/branding/revisions/{id}`, `GET /public/branding` (no auth, cacheable).
4. **Upload:** `POST /admin/branding/assets` (multipart `file` + `slot`) with every check in BRANDING_MEDIA_SECURITY.md. Store through the media service; never base64.
5. **Writes:** `PUT /admin/branding/draft`, `POST /admin/branding/draft/discard`, `POST /admin/branding/publish`, `POST /admin/branding/revisions/{id}/rollback`, each with `baseVersion` (409 `stale_version`) and the publish checks in BRANDING_VERSIONING_AND_PUBLISHING.md.
6. **Audit** events: `branding.draft_saved`, `branding.draft_discarded`, `branding.asset_uploaded`, `branding.published` (sensitive), `branding.rolled_back` (sensitive).
7. **Propagation:** call the frontend revalidation hook with tag `branding` after publish/rollback; use `PublicBranding.email` in email templates.

## Must match the frontend

- Slot keys, allowed types, sizes and dimensions: `BRAND_ASSET_RULES` in `lib/branding/rules.ts`.
- Contrast pairs and threshold (4.5:1): `brandContrast` in the same file.
- Colour format: `#rrggbb` lower-case. Display name 1–40 characters, short name 0–12 (control characters and `<` `>` stripped).
- Error codes as listed in the specification; the console maps them to messages.
- Public response: empty slots already resolved to the Stayverz default URLs, so consumers never handle `null`.

## Not done by the frontend

- No real storage, CDN, virus scan or SVG sanitising: the mock only inspects files and refuses unsafe SVG patterns.
- No email sending.
- No multi-tenant or per-locale branding.

## Mock behaviour to drop

`mocks/branding/store.ts` keeps state in `.mock-data/branding.json` and files under `.mock-data/media/`, served by `app/cms/branding/[id]/[file]` (404 in API mode). Nothing from it is needed in production.
