# CMS integration guide

How the frontend talks to the CMS API, and how to switch from mock data to the real backend. Configuration is unchanged from Package 1 (`ADMIN_ENVIRONMENT_VARIABLES.md`): **no new environment variables**.

| Variable | Effect on the CMS |
|---|---|
| `STAYVERZ_API_MODE=mock` | Development sample data (`services/mock/cms.ts`), uploads stored in `.mock-data/cms-media/`. Not allowed in production builds. |
| `STAYVERZ_API_MODE=api` | Every CMS call goes to `NEXT_PUBLIC_API_BASE_URL` + `/api/v1/…` via `services/http/cms.ts`. No mock fallback. |
| `NEXT_PUBLIC_API_BASE_URL` | API origin (Package 1). |

## Layers

| Layer | File | Notes |
|---|---|---|
| Endpoint paths | `lib/api/endpoints.ts` → `cms`, `pages` | One place for every path. |
| Contract | `services/cms-contract.ts` | `CmsService`, `PublicContentService`, `MEDIA_RULES`. Both implementations satisfy it. |
| HTTP | `services/http/cms.ts` | Envelope parsing and response shape checks via `lib/api/client.ts` (Package 1). Uploads are `multipart/form-data`. |
| Mock | `services/mock/cms.ts`, `mocks/cms/*` | Same rules as the API: versions, legal protection, revisions, media sniffing. |
| Selection | `services/index.ts` → `cmsService()`, `publicContentService()` | By `STAYVERZ_API_MODE`. |
| Cached public reads | `lib/api/cms.ts` | `getPublicPage`, `getPublicPages` (`use cache`, tags). |
| Server actions | `features/cms/actions.ts`, `features/admin/actions.ts` (blog) | Check permission, validate, pass `reason`, map errors, revalidate tags. |
| Upload route | `app/cms/media/route.ts` | Browser → console → API, same-origin, staff + `media.manage`. |
| Mock file route | `app/cms/media/[id]/[file]/route.ts` | 404 in API mode. |

## Request conventions the backend must honour

- Bearer staff token on `/admin/*` (attached by `lib/api/client.ts`), `Accept-Language` for messages.
- Envelope `{ success, data, message, errors }`; field errors as `fieldErrors` keyed by path (`slug`, `en.title`, `en.seo.ogImage`, `version`).
- Specific codes the console reacts to: `fieldErrors.version` (409 stale) → conflict banner; `fieldErrors.slug = "slug_taken"`; `fieldErrors.page = "protected_page"`; `fieldErrors.media = "media_in_use"`; `fieldErrors.file` = `file_type` / `file_too_large` / `file_dimensions`.
- Saves return `SaveResult { id, version, updatedAt }` (pages) or the full article (blog); the console keeps the returned `version` for the next autosave.

## Error handling in the console

- Any failed save shows "Couldn't save the draft" with Retry; text stays on screen.
- 409 conflict stops autosave and offers Reload.
- Upload failures show per file with Retry; nothing is inserted into the document unless the API returned a `ContentMedia`.
- Network errors in API mode are failures, never silent mock data.

## Switching to the real API

1. Implement the endpoints in CMS_API_SPECIFICATION.md and the Package 1 changes.
2. Set `STAYVERZ_API_MODE=api` and `NEXT_PUBLIC_API_BASE_URL`.
3. Configure the CDN host for media (CMS_OPEN_QUESTIONS.md Q4).
4. Seed the five system pages (CMS_BACKEND_HANDOFF.md).
5. Run the test cases in CMS_API_TEST_CASES.md against staging and the console smoke checks below.

## Console smoke checks (staging)

- Edit About Us in English, wait for "Draft saved", reload: text kept; public `/pages/about-us` unchanged.
- Publish English only; `/pages/about-us` shows it, `/bn/pages/about-us` still shows the old Bangla.
- Upload a JPEG in the editor: progress bar, image appears with a CDN URL; reload keeps it.
- Try uploading a `.svg` and a 12 MB file: both refused with a message.
- Open the same page in two tabs, edit both: the second save shows the conflict banner.
- As a staff member without `pages.publish`, the publish panel is hidden and a direct action call is refused (403).

## Regenerating these docs

`npm run docs:cms-api` regenerates the four generated files in this folder from `scripts/cms-api-docs/catalog.mjs` and the TypeScript DTOs. When an endpoint changes in `services/http/cms.ts`, update `catalog.mjs` in the same change.
