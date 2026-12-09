# CMS backend handoff

## 1. Existing frontend features (before Package 2, unchanged)

- Blog list, Markdown article editor, SEO panel and score, taxonomy, public blog with hreflang and sitemap (Package 1 `content` module).
- Help/FAQ: **no** existing module manages help/FAQ content, and none was added (decision in CMS_OPEN_QUESTIONS.md Q6).
- No media upload existed for content; article images were pasted URLs.

## 2. New frontend features (implemented, running on mock data)

- One reusable Tiptap editor (`components/editor/`), lazy-loaded on editing pages only, with an **article** preset and a simpler **page** preset: headings H1–H6, bold, italic, underline, strike, inline code, text colour, highlight, font size, alignment, lists, quote, info box, divider, links (internal page picker), tables, code blocks with language, undo/redo, shortcuts, slash menu, floating selection toolbar, drag-and-drop blocks (and Alt+↑/↓), images (resize, align, caption, alt, replace, delete), galleries (layouts, drag reorder), image-and-text blocks, YouTube embeds, table of contents.
- Media library and picker with upload progress, failure and retry; library page with alt/caption editing, replace and delete.
- Blog: working copy vs public copy, autosave with conflict detection, featured article, hero and OG image from the library, preview, publish/schedule/unpublish/archive, revision history with preview and restore, list filters for unpublished and archived.
- Website Content: list (search, language and status filters, last editor), create custom page, EN/BN editor tabs, SEO and OG image per language, per-language publish, unpublish, archive, preview, revisions, legal page protection.
- Public `/pages/{slug}` (EN/BN), pages sitemap, hreflang, canonical, 404 for anything unpublished; article pages render the new document format.
- 12 new permissions, role template update, nav group "Content".

## 3. New backend endpoints required

23 endpoints (CMS_API_CATALOG.md): 12 website pages, 3 article revisions, 6 media, 2 public pages.

## 4. Changes to existing Package 1 endpoints

6 endpoints (CMS_API_SPECIFICATION.md § Changed endpoints): list/get/create/update article, article status, public article.

## 5. Backend business logic to implement

1. Permissions and the one-off migration of saved roles (CMS_AUTH_AND_RBAC.md).
2. Document validator shared by pages and articles (CMS_CONTENT_SCHEMA.md); reject, don't strip, unknown nodes and unsafe URLs.
3. Draft/public copy model for articles (`published_snapshot`) and pages (translation rows per copy).
4. Optimistic concurrency (`version`, `baseVersion`, 409 `stale_version`).
5. Revisions: write on every save/publish/unpublish/restore/archive; merge autosaves; retention rules.
6. Legal and system page protection rules.
7. Scheduled article publishing timer (copies the working copy at `publishAt`) and the revalidation call to the frontend.
8. Media: type sniffing, size/dimension limits, re-encoding, variants, CDN delivery, usage tracking, delete protection.
9. Audit events for every mutation (Package 1 `admin_audit_log`).
10. Public pages endpoints with caching headers; only published copies.

## 6. Seed data

| id | kind | slug | protected |
|---|---|---|---|
| `page_about` | about | `about-us` | no |
| `page_contact` | contact | `contact-us` | no |
| `page_terms` | terms | `terms-and-conditions` | yes |
| `page_privacy` | privacy | `privacy-policy` | yes |
| `page_refund` | refund | `cancellation-and-refund-policy` | yes |

The mock seed (`mocks/cms/seed.ts`) contains **placeholder text only**; legal pages are marked as sample text. Real legal copy must come from Stayverz before launch.

## 7. Public rendering and cache invalidation

See CMS_PUBLIC_RENDERING_AND_SEO.md. The console revalidates its own caches on publish. The backend must notify the frontend for changes it makes on its own (scheduled publishing, media replacement): CMS_OPEN_QUESTIONS.md Q1.

## 8. Mock-only behaviour (not real)

- Uploads in mock mode are stored locally and served by a development route; no processing, no variants, no CDN. **No real media upload has been tested against a backend.**
- Revisions, versions and audit entries are kept in `.mock-data/` JSON.
- Scheduled articles become visible when their time passes on read; there is no timer.

## 9. Open decisions

CMS_OPEN_QUESTIONS.md.
