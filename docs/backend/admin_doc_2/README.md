# Stayverz Backend Documentation — Package 2: CMS

**This is Documentation Package 2.** Package 1 (`docs/backend/admin/`, 164 endpoints, 17 modules, 40 permissions) was delivered earlier and is **unchanged**. Package 2 covers what the Admin and Super Admin console added for content management:

- Blog CMS: rich article editor, draft vs live copy, revisions, lifecycle states.
- The shared Tiptap editor and its versioned JSON document format.
- Content media management (image upload, metadata, replace, delete).
- Static Website Pages: About, Contact, Terms and Conditions, Privacy Policy, Cancellation and Refund, and custom pages, in English and Bangla.

Package 2 **extends** Package 1 and does not replace it. Read both together: Package 1 for everything shared, Package 2 for what is new.

## What to read in Package 1 first

| Topic | Package 1 document |
|---|---|
| Sign-in, tokens, staff 2FA, permission model | `ADMIN_AUTH_AND_RBAC.md` |
| URL conventions, envelope, errors, `reason`, idempotency | `ADMIN_API_SPECIFICATION.md` (Conventions) |
| Audit log table and event shape | `ADMIN_DATABASE_DESIGN.md` (`admin_audit_log`), `ADMIN_AUTH_AND_RBAC.md` |
| Lists, filters, pagination | `ADMIN_FILTERING_AND_PAGINATION.md` |
| Existing blog endpoints and tables (`blog_posts`, `blog_categories`, `blog_authors`) | `ADMIN_API_SPECIFICATION.md` § Content and blog, `ADMIN_DATABASE_DESIGN.md` |
| Environment variables, API base URL, mock vs api mode | `ADMIN_ENVIRONMENT_VARIABLES.md`, `ADMIN_INTEGRATION_GUIDE.md` |
| Blog cache revalidation hook | `ADMIN_INTEGRATION_GUIDE.md` § 6 |

## Package 2 files

| File | Purpose |
|---|---|
| `CMS_API_SPECIFICATION.md` | Every new endpoint: auth, permission, query, body, response, rules, errors, audit, examples. Plus the 6 extended Package 1 endpoints. *Generated.* |
| `CMS_API_CATALOG.md` | One-line index of all endpoints. *Generated.* |
| `CMS_OPENAPI.yaml` | OpenAPI 3.1 for the new endpoints, schemas from the TypeScript DTOs. *Generated.* |
| `CMS_POSTMAN_COLLECTION.json` | Postman collection of the new endpoints. *Generated.* |
| `CMS_AUTH_AND_RBAC.md` | 12 new permissions, role templates, enforcement rules. |
| `CMS_DATABASE_DESIGN.md` | New tables, columns added to `blog_posts`, indexes, retention. |
| `CMS_FILTERING_AND_PAGINATION.md` | List filters for pages and media. |
| `CMS_MEDIA_MANAGEMENT.md` | Upload validation, processing, storage, delivery, deletion. |
| `CMS_CONTENT_SCHEMA.md` | The document format: nodes, marks, attributes, limits, sanitising, migration. |
| `CMS_PUBLIC_RENDERING_AND_SEO.md` | Public routes, caching, revalidation, sitemap, hreflang. |
| `CMS_REVISION_AND_PUBLISHING.md` | Draft/live model, states, versions, autosave, revisions, audit. |
| `CMS_INTEGRATION_GUIDE.md` | How the frontend calls the API, switching mock → api, testing. |
| `CMS_BACKEND_HANDOFF.md` | What exists, what is mock-only, exactly what the backend must build. |
| `CMS_SRS_COMPLIANCE.md` | Requirement-by-requirement status. |
| `CMS_API_TEST_CASES.md` | Backend acceptance tests. |
| `CMS_MODULE_AUDIT.md` | What was inspected, reused, added; known limits. |
| `CMS_OPEN_QUESTIONS.md` | Decisions the product or backend team still owes. |

Regenerate the four generated files with `npm run docs:cms-api` (scripts/cms-api-docs/). That script writes only to this folder. **Do not run `npm run docs:admin-api` to refresh Package 2**: it rewrites Package 1.

## Numbers

- **23 new endpoints** (12 pages, 3 article revisions, 6 media, 2 public) and **6 extended Package 1 endpoints**.
- **12 new permissions** (see CMS_AUTH_AND_RBAC.md).
- **5 new tables** and columns on `blog_posts` (see CMS_DATABASE_DESIGN.md).

## Implementation order

1. **Permissions** (CMS_AUTH_AND_RBAC.md): add the 12 permissions and the split of `blog.manage`; migrate role templates. Everything else depends on them.
2. **Media** (`content_media`, upload/processing/storage, 6 endpoints). Articles and pages reference media ids.
3. **Document validation** (CMS_CONTENT_SCHEMA.md): one validator shared by pages and articles.
4. **Revisions** (`content_revisions`) and the draft/live model for pages (12 endpoints).
5. **Article extensions**: `document`, `version`, published copy, revisions, new statuses (6 changed + 3 new endpoints).
6. **Public pages** (2 endpoints) and revalidation calls on publish.
7. Seed the five system pages (CMS_BACKEND_HANDOFF.md § Seed data).

Dependencies on Package 1: staff auth and 2FA, `admin_accounts`/roles/permissions, `admin_audit_log`, `blog_posts`/`blog_categories`/`blog_authors`, the response envelope and error codes, the revalidation hook convention.
