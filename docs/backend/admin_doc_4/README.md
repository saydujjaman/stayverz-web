# Stayverz Backend Documentation — Package 4: Branding and Identity

**This is Documentation Package 4.** Packages 1 (`docs/backend/admin/`), 2 (`admin_doc_2/`) and 3 (`admin_doc_3/`) are **unchanged**. Package 4 covers **Settings → Branding & Identity** in the Admin/Super Admin console:

- Brand files: main logo, white (reversed) logo, compact logo, favicon, PWA icon, app icon, splash logo, social share (OG) image and an optional email logo. Upload, replace, preview on light/dark/transparent backgrounds, remove (back to the Stayverz default).
- Identity: display name, short name, primary, secondary and accent colours, with contrast checks. Stayverz defaults are kept; there is no dark mode and no new theme.
- Live previews (desktop and mobile header, footer, browser tab, home-screen icon, splash, email header). Drafts never publish.
- Draft → publish → version history → rollback, with audit entries and a reason for every publish and rollback.
- One branding resolver that feeds the header and footer logos, favicon, metadata, PWA manifest, Open Graph image, theme colours and email settings, with cache revalidation.

## Read first in the earlier packages

| Topic | Document |
|---|---|
| Sign-in, tokens, staff 2FA, permission model | Package 1 `ADMIN_AUTH_AND_RBAC.md` |
| Envelope, errors, `reason`, idempotency | Package 1 `ADMIN_API_SPECIFICATION.md` (Conventions) |
| Audit log | Package 1 `ADMIN_DATABASE_DESIGN.md` (`admin_audit_log`) |
| Platform config and theme tokens | Package 1 `ADMIN_INTEGRATION_GUIDE.md` (platform config) |
| Media storage and CDN | Package 2 `CMS_MEDIA_MANAGEMENT.md` |
| Frontend revalidation hook (proposed) | Package 2 `CMS_OPEN_QUESTIONS.md` Q1 |

## Package 4 files

| File | Purpose |
|---|---|
| `BRANDING_API_SPECIFICATION.md` | Every endpoint with rules, errors, audit and examples. *Generated.* |
| `BRANDING_API_CATALOG.md` | Index of the 9 endpoints. *Generated.* |
| `BRANDING_OPENAPI.yaml` | OpenAPI 3.1 from the TypeScript DTOs. *Generated.* |
| `BRANDING_POSTMAN_COLLECTION.json` | Postman collection. *Generated.* |
| `BRANDING_DATABASE_DESIGN.md` | Tables, constraints, retention. |
| `BRANDING_AUTH_AND_RBAC.md` | 5 permissions, Super Admin defaults, enforcement. |
| `BRANDING_MEDIA_SECURITY.md` | Per-slot file rules, SVG sanitising, storage and delivery headers. |
| `BRANDING_VERSIONING_AND_PUBLISHING.md` | Draft/published model, versions, publish checks, rollback, audit. |
| `BRANDING_FRONTEND_INTEGRATION.md` | The resolver and every consumer, defaults, caching, mock vs api mode. |
| `BRANDING_BACKEND_HANDOFF.md` | What exists, what is mock-only, what the backend must build. |
| `BRANDING_TEST_CASES.md` | API and end-to-end test cases. |
| `BRANDING_OPEN_QUESTIONS.md` | Decisions still open. |

Regenerate the four generated files with `npm run docs:branding-api` (`scripts/branding-api-docs/`). Do not edit them by hand.

## Status

All endpoints are **PROPOSED**. The console runs on the development mock (`services/mock/branding.ts`). `services/http/branding.ts` implements the contract but has not been run against a real backend. **No upload is simulated in API mode**: uploads go to `POST /admin/branding/assets`.
