# CMS module audit

What was inspected before building, what was reused, what was added, and known limits.

## Inspected

| Area | Finding | Decision |
|---|---|---|
| Blog Management (Package 1) | Markdown textarea editor, SEO panel and score, taxonomy, publish/schedule, no revisions, edits went live immediately | Kept the module and routes; replaced the textarea with the shared editor; added draft/live copies, versions, revisions, new states |
| SEO module | `lib/seo/*`: localized roots (EN unprefixed, BN `/bn`), proxy existence check, sitemap segments, JSON-LD | Extended: `/pages` root, `staticPage` kind, `pages` sitemap segment. Programmatic SEO pages untouched |
| Help/FAQ | No module, no routes, no data | Not built (CMS_OPEN_QUESTIONS.md Q6) |
| Legal/content pages | None (no About/Terms/Privacy routes or data) | New Website Content module |
| Navigation and RBAC | `config/admin-navigation.ts`, `config/admin-permissions.ts`, role templates, `SPLIT_PERMISSIONS` migration | New "Content" group; 12 permissions; split of `blog.manage` |
| Mock/API services | `services/{mock,http}`, `services/index.ts`, `lib/api/client.ts` | New `CmsService` contract with both implementations; no duplicate client |
| Package 1 docs and generator | `docs/backend/admin/`, `scripts/admin-api-docs/` | Untouched output. `readSchemas` gained an optional `sources` argument (default unchanged) so Package 2 reuses it. New generator `scripts/cms-api-docs/` writes only here |
| Translations | `messages/en.json`, `bn.json`, typed keys, `i18n:check` | All new strings in both languages |
| Media upload | None for content (host listing photos are a separate host flow, not reused) | New media contract and upload route |

## Reused

Admin shell and `adminPage()` wrapper, `staffWith`/`requirePermission`, `ActionButton` (confirm + reason), `Badge`, form controls, `DataTable`/`FilterTabs`/`ListToolbar`, audit `record()`, mock persistence, `apiRequest` client, SEO helpers, blog SEO score (fed from the document), `headingId` from the Markdown renderer.

## Added

| Area | Files |
|---|---|
| Editor | `components/editor/*` (rich-editor, extensions, node-views, slash-command, block-handle, media-dialog, upload, use-autosave, lazy-editor, editor.css) |
| Content format | `types/cms.ts`, `lib/content/{schema,outline,embeds,validate-page}.ts`, `components/content/rich-content.tsx` |
| CMS UI | `components/cms/*`, `features/cms/*`, `app/[lang]/admin/content/**`, `app/[lang]/admin/blog/[id]/preview` |
| Services | `services/cms-contract.ts`, `services/{mock,http}/cms.ts`, `mocks/cms/*`, `lib/api/cms.ts` |
| Public | `app/[lang]/(public)/pages/[slug]`, sitemap `pages`, blog renderer switch |
| Routes | `app/cms/media/route.ts`, `app/cms/media/[id]/[file]/route.ts` (proxy matcher excludes `cms/`) |

## Dependencies added (all MIT, free)

`@tiptap/react`, `@tiptap/pm`, `@tiptap/core`, `@tiptap/starter-kit`, `@tiptap/extension-text-style`, `-highlight`, `-text-align`, `-table`, `-youtube`, `-file-handler`, `-list`, `-blockquote`, `@tiptap/extensions`, `@tiptap/suggestion` (3.35.x). No Tiptap Pro/cloud extensions. The drag-handle extension was not used (it pulls collaboration peers); a small custom block handle replaces it.

## Known limits

- Mock media has no processing or variants; real upload is untested without a backend.
- Scheduled publishing depends on a backend timer; the mock reveals scheduled articles on read.
- Backend-initiated revalidation endpoint not built (Q1).
- Table column resizing is not enabled (cell widths are kept if present).
- Revision "changes" lists changed field names, not a word-level diff.
- Revision preview renders one language of a page (the active tab).
