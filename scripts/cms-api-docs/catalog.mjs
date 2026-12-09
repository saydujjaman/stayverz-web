/**
 * Documentation Package 2 (CMS) endpoint catalogue: the one source for
 * docs/backend/admin_doc_2/CMS_API_CATALOG.md, CMS_API_SPECIFICATION.md,
 * CMS_OPENAPI.yaml and CMS_POSTMAN_COLLECTION.json.
 *
 * Every NEW entry matches a call in services/http/cms.ts (paths from
 * lib/api/endpoints.ts → `cms` and `pages`). CHANGED entries are Package 1
 * endpoints (docs/backend/admin/) whose contract Package 2 extends; they match
 * services/http/admin.ts → `blog` and the public blog service.
 *
 * Fields: id, m, p (relative to /api/v1), perm (permission, "public" or a
 * per-value rule), sum, q (query names, see QUERY), body / resp (schema name,
 * "Page<X>", "X[]", "Revision<X>" or inline schema), multipart (upload form),
 * reason, errors, rules, audit, ent, idem, ex (request/response examples).
 */

export const MODULES = [
  ["pages", "Website pages", "About, Contact, Terms, Privacy, Cancellation/Refund and custom pages; English and Bangla versions; draft, publish, unpublish, archive, revisions."],
  ["articles", "Blog article revisions and lifecycle", "Revision history and restore for articles, plus the Package 1 blog endpoints that Package 2 extends (document format, versions, lifecycle states)."],
  ["media", "Content media", "Image upload, metadata, replacement and deletion for articles and pages. The backend validates, processes, stores and serves files."],
  ["public", "Public content delivery", "Published website pages for the public site (no authentication, cacheable)."],
];

export const QUERY = {
  q: { schema: { type: "string", maxLength: 120 }, desc: "Free-text search. Pages: slug and both titles. Media: filename, alt text, caption." },
  status: { schema: { type: "string", maxLength: 120 }, desc: "Comma-separated statuses (draft, published, unpublished, archived). Without it, archived rows are left out." },
  type: { schema: { type: "string", enum: ["en", "bn"] }, desc: "Pages: only pages that have a draft in this language." },
  sort: { schema: { type: "string", enum: ["updatedAt", "title", "createdAt"] }, desc: "Sort field. Default updatedAt." },
  dir: { schema: { type: "string", enum: ["asc", "desc"] }, desc: "Sort direction. Default desc." },
  page: { schema: { type: "integer", minimum: 1, default: 1 }, desc: "1-based page number." },
  pageSize: { schema: { type: "integer", minimum: 1, maximum: 100, default: 20 }, desc: "Rows per page (max 100)." },
  slug: { schema: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 90 }, desc: "The slug to check." },
  excludeId: { schema: { type: "string", maxLength: 80 }, desc: "Ignore this page (its own current slug)." },
  locale: { schema: { type: "string", enum: ["en", "bn"] }, desc: "Content language. Also accepted as the Accept-Language header; the query wins." },
};

const list = ["q", "status", "sort", "dir", "page", "pageSize"];
const obj = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const locales = { type: "array", items: ref("ContentLocale"), maxItems: 2, uniqueItems: true };
const reasonOnly = obj({ reason: { type: "string", maxLength: 500 } }, []);

const actor = { id: "adm_01", name: "Nusrat Jahan", role: "admin" };
const doc = { schemaVersion: 1, doc: { type: "doc", content: [{ type: "heading", attrs: { level: 2, textAlign: null }, content: [{ type: "text", text: "Who we are" }] }, { type: "paragraph", content: [{ type: "text", text: "Stayverz connects guests with verified hosts across Bangladesh." }] }] } };
const translation = (title) => ({ title, summary: "Short description under the title.", document: doc, seo: { metaTitle: "", metaDescription: "", ogImage: "", robotsIndex: true } });
const pageInput = { slug: "about-us", translations: { en: translation("About Stayverz"), bn: translation("স্টেভার্জ সম্পর্কে") } };
const page = {
  id: "page_about", kind: "about", slug: "about-us", protected: false, status: "published", draft: pageInput,
  published: { en: translation("About Stayverz"), bn: translation("স্টেভার্জ সম্পর্কে") }, publishedSlug: "about-us", unpublishedChanges: [],
  version: 7, createdAt: "2026-11-10T08:00:00.000Z", updatedAt: "2026-12-07T10:15:00.000Z", updatedBy: actor, publishedAt: "2026-12-01T09:00:00.000Z", publishedBy: actor,
};
const summary = { id: "page_about", kind: "about", slug: "about-us", protected: false, status: "published", title: "About Stayverz", draftLocales: ["en", "bn"], publishedLocales: ["en", "bn"], unpublishedChanges: [], updatedAt: "2026-12-07T10:15:00.000Z", updatedBy: actor, publishedAt: "2026-12-01T09:00:00.000Z" };
const revision = { id: "rev_0192", entity: "page", entityId: "page_about", number: 12, kind: "published", locale: "en", editor: actor, createdAt: "2026-12-01T09:00:00.000Z", changes: ["en.title", "en.document"], note: "Updated company address" };
const media = {
  id: "med_7f3a", kind: "image", url: "https://cdn.styverze.com/media/med_7f3a/coxs-bazar-beach.webp?v=1",
  variants: { thumb: "https://cdn.styverze.com/media/med_7f3a/thumb.webp?v=1", medium: "https://cdn.styverze.com/media/med_7f3a/medium.webp?v=1", large: "https://cdn.styverze.com/media/med_7f3a/large.webp?v=1" },
  filename: "coxs-bazar-beach.webp", mimeType: "image/webp", sizeBytes: 482113, width: 2400, height: 1350, alt: "Sunset over Cox's Bazar beach", caption: "Laboni Point at sunset",
  usageCount: 2, createdAt: "2026-12-05T11:00:00.000Z", createdBy: actor, updatedAt: "2026-12-05T11:00:00.000Z",
};
const saved = { id: "page_about", version: 8, updatedAt: "2026-12-07T10:16:02.000Z" };
const pageOf = (item) => ({ items: [item], total: 1, page: 1, pageSize: 20 });

export const ENDPOINTS = [
  // ---------------------------------------------------------------- pages
  { mod: "pages", id: "listPages", m: "GET", p: "/admin/cms/pages", perm: "pages.view", sum: "Website pages, newest change first. No documents in list rows.", q: [...list, "type"], resp: "Page<ContentPageSummary>", ent: ["content_pages", "content_page_translations"],
    rules: ["Archived pages appear only when `status` includes `archived`.", "`title` is the English draft title, else the Bangla one."], ex: { resp: pageOf(summary) } },
  { mod: "pages", id: "getPage", m: "GET", p: "/admin/cms/pages/{id}", perm: "pages.view", sum: "One page: the draft (working copy) and the published copy per language. Also used for the staff-only preview.", resp: "ContentPage", errors: [404], ent: ["content_pages", "content_page_translations"], ex: { resp: page } },
  { mod: "pages", id: "createPage", m: "POST", p: "/admin/cms/pages", perm: "pages.create", sum: "Create a custom page. Always a draft; nothing is public until published.", body: "ContentPageInput", resp: "ContentPage", reason: "optional", idem: true, errors: [409, 422], audit: "page.created", ent: ["content_pages", "content_page_translations", "content_revisions"],
    rules: ["`kind` is always `custom`; system pages (about, contact, terms, privacy, refund) are seeded, never created.", "Slug: lowercase a-z, 0-9 and single hyphens, max 90, unique across pages (409 `slug_taken`). Reserved: `admin`, `api`, `blog`, `stays`, `rooms`, `categories`, `pages`.", "At least one language. Document validated as in CMS_CONTENT_SCHEMA.md (422 `invalid_document`)."],
    ex: { body: { ...pageInput, slug: "how-hosting-works", reason: "" }, resp: { ...page, id: "page_01JF", kind: "custom", slug: "how-hosting-works", status: "draft", published: {}, publishedSlug: null, version: 1 } } },
  { mod: "pages", id: "savePageDraft", m: "PUT", p: "/admin/cms/pages/{id}/draft", perm: "pages.edit", sum: "Save the working copy (manual save or autosave). Never changes the public page.", body: { allOf: [ref("ContentPageInput"), obj({ baseVersion: { type: "integer", minimum: 0 }, autosave: { type: "boolean" }, reason: { type: "string", maxLength: 500 } }, ["baseVersion"])] }, resp: "SaveResult", errors: [404, 409, 422], audit: "page.draft_saved (manual saves only)", ent: ["content_pages", "content_page_translations", "content_revisions"],
    rules: ["Optimistic concurrency: `baseVersion` must equal the stored version, else 409 `stale_version` with the current version in `fieldErrors.version`. Success increments `version`.", "System page slugs cannot change (422 `system_slug`). Archived pages refuse saves (409 `archived`).", "`autosave: true` writes no audit entry; autosave revisions by the same editor within 2 minutes are merged into one.", "Recompute `unpublishedChanges` per language (draft differs from published)."],
    ex: { body: { ...pageInput, baseVersion: 7, autosave: true, reason: "" }, resp: saved } },
  { mod: "pages", id: "publishPage", m: "POST", p: "/admin/cms/pages/{id}/publish", perm: "pages.publish", sum: "Copy the draft of the chosen languages to the public copy.", body: obj({ locales, reason: { type: "string", maxLength: 500 } }, ["locales"]), resp: "ContentPage", reason: "required for protected (legal) pages, optional otherwise", idem: true, errors: [404, 409, 422], audit: "page.published", ent: ["content_pages", "content_page_translations", "content_revisions"],
    rules: ["Each chosen language must have a valid draft (422 `missing_translation`).", "Legal pages (`protected: true`) need a reason of at least 5 characters (422 `reason_required`).", "Writes a `published` revision per language and sets `publishedAt`/`publishedBy`. The previous published copy stays in revisions.", "After commit: revalidate public tags `public-pages` and `public-pages-{slug}` (CMS_PUBLIC_RENDERING_AND_SEO.md)."],
    ex: { body: { locales: ["en", "bn"], reason: "Updated cancellation window to 48 hours" }, resp: page } },
  { mod: "pages", id: "unpublishPage", m: "POST", p: "/admin/cms/pages/{id}/unpublish", perm: "pages.unpublish", sum: "Take languages offline (all when `locales` is empty). The draft is kept.", body: obj({ locales, reason: { type: "string", minLength: 5, maxLength: 500 } }), resp: "ContentPage", reason: "required", errors: [404, 422], audit: "page.unpublished", ent: ["content_pages", "content_page_translations", "content_revisions"],
    rules: ["Status becomes `unpublished` when no language is live.", "Public requests for an offline language return 404. Revalidate as for publish."], ex: { body: { locales: ["bn"], reason: "Bangla text under legal review" }, resp: { ...page, status: "published", published: { en: translation("About Stayverz") } } } },
  { mod: "pages", id: "archivePage", m: "POST", p: "/admin/cms/pages/{id}/archive", perm: "pages.delete", sum: "Soft-delete a custom page (goes offline, leaves the list).", body: reasonOnly, resp: "ContentPage", reason: "required", errors: [404, 422], audit: "page.archived", ent: ["content_pages", "content_revisions"],
    rules: ["Refused for legal pages (422 `protected_page`) and system pages (422 `system_page`).", "Nothing is hard-deleted; revisions are retained."], ex: { body: { reason: "Campaign page no longer needed" }, resp: { ...page, kind: "custom", status: "archived", published: {} } } },
  { mod: "pages", id: "unarchivePage", m: "POST", p: "/admin/cms/pages/{id}/unarchive", perm: "pages.delete", sum: "Bring an archived page back as an unpublished draft.", body: reasonOnly, resp: "ContentPage", reason: "optional", errors: [404, 409], audit: "page.unarchived", ent: ["content_pages"],
    rules: ["409 `slug_taken` if another page took the slug meanwhile."], ex: { body: { reason: "" }, resp: { ...page, kind: "custom", status: "unpublished", published: {} } } },
  { mod: "pages", id: "pageSlugAvailable", m: "GET", p: "/admin/cms/pages/slug-availability", perm: "pages.view", sum: "Whether a slug is free (live check while typing).", q: ["slug", "excludeId"], resp: obj({ available: { type: "boolean" } }), ent: ["content_pages"], ex: { resp: { available: true } } },
  { mod: "pages", id: "listPageRevisions", m: "GET", p: "/admin/cms/pages/{id}/revisions", perm: "pages.view", sum: "Revision history, newest first (no snapshots).", resp: "RevisionSummary[]", errors: [404], ent: ["content_revisions"], ex: { resp: [revision] } },
  { mod: "pages", id: "getPageRevision", m: "GET", p: "/admin/cms/pages/{id}/revisions/{revisionId}", perm: "pages.view", sum: "One revision with its full snapshot (preview before restore).", resp: "Revision<ContentPageInput>", errors: [404], ent: ["content_revisions"], ex: { resp: { ...revision, entity: "page", entityId: "page_about", snapshot: pageInput } } },
  { mod: "pages", id: "restorePageRevision", m: "POST", p: "/admin/cms/pages/{id}/revisions/{revisionId}/restore", perm: "pages.restore", sum: "Copy a revision into the draft. Never publishes.", body: reasonOnly, resp: "ContentPage", reason: "optional", idem: true, errors: [404, 409], audit: "page.revision_restored", ent: ["content_pages", "content_revisions"],
    rules: ["Writes a `restored` revision whose note names the source revision number.", "System page slugs are kept even if the revision had another slug."], ex: { body: { reason: "Roll back accidental edit" }, resp: { ...page, unpublishedChanges: ["en"], version: 8 } } },

  // ---------------------------------------------------------------- articles
  { mod: "articles", id: "listArticleRevisions", m: "GET", p: "/admin/blog/posts/{id}/revisions", perm: "blog.view", sum: "Article revision history, newest first.", resp: "RevisionSummary[]", errors: [404], ent: ["content_revisions"], ex: { resp: [{ ...revision, id: "rev_0311", entity: "article", entityId: "post_coxs_guide", locale: "en", changes: ["title", "document"] }] } },
  { mod: "articles", id: "getArticleRevision", m: "GET", p: "/admin/blog/posts/{id}/revisions/{revisionId}", perm: "blog.view", sum: "One article revision with its snapshot (a BlogPostInput).", resp: "Revision<BlogPostInput>", errors: [404], ent: ["content_revisions"], ex: { resp: { ...revision, id: "rev_0311", entity: "article", entityId: "post_coxs_guide", snapshot: { locale: "en", translationKey: "coxs-guide", title: "Where to stay in Cox's Bazar", slug: "where-to-stay-coxs-bazar", excerpt: "Areas compared.", content: "", document: doc, featured: true, featuredImage: { url: media.url, alt: media.alt, mediaId: media.id }, categoryId: "cat_guides", tags: ["beach"], authorId: "auth_1", relatedIds: [], seo: { metaTitle: "", metaDescription: "", focusKeyword: "cox's bazar", keywords: [], canonicalUrl: "", ogTitle: "", ogDescription: "", ogImage: "", robotsIndex: true, robotsFollow: true, schemaType: "BlogPosting", breadcrumbs: true } } } } },
  { mod: "articles", id: "restoreArticleRevision", m: "POST", p: "/admin/blog/posts/{id}/revisions/{revisionId}/restore", perm: "blog.restore", sum: "Copy a revision into the article's working copy. Never publishes.", body: reasonOnly, resp: "SaveResult", reason: "optional", idem: true, errors: [404, 409], audit: "post.revision_restored", ent: ["blog_posts", "content_revisions"],
    rules: ["Archived articles refuse (409 `archived`). Locale and translationKey are kept.", "409 `slug_taken` when the revision's slug is now used by another article in the same language."], ex: { body: { reason: "" }, resp: { id: "post_coxs_guide", version: 15, updatedAt: "2026-12-07T10:20:00.000Z" } } },

  // ---------------------------------------------------------------- media
  { mod: "media", id: "listMedia", m: "GET", p: "/admin/cms/media", perm: "media.manage", sum: "The media library, newest first.", q: ["q", "sort", "dir", "page", "pageSize"], resp: "Page<ContentMedia>", ent: ["content_media"], ex: { resp: pageOf(media) } },
  { mod: "media", id: "uploadMedia", m: "POST", p: "/admin/cms/media", perm: "media.manage", sum: "Upload one image (multipart/form-data). The backend validates, measures, strips metadata, builds variants and stores it.", multipart: true, resp: "ContentMedia", reason: "optional", idem: true, errors: [413, 415, 422], audit: "media.uploaded", ent: ["content_media"],
    rules: ["Fields: `file` (required), `alt` (≤250), `caption` (≤300), `clientWidth`, `clientHeight` (browser-measured hints; the server measures again and its values win), `reason`.", "Types by magic bytes, not extension or Content-Type: JPEG, PNG, WebP, AVIF, GIF (415 `file_type`). SVG is refused here.", "Max 10 MB (413 `file_too_large`); 32 px ≤ each side; ≤ 40 megapixels (422 `file_dimensions`).", "Strip EXIF/GPS. Store the original privately; serve variants `thumb` 320w, `medium` 960w, `large` 1920w as WebP from the CDN.", "Never accept base64 or data: URLs in any content field."],
    ex: { body: { file: "(binary)", alt: media.alt, caption: media.caption, clientWidth: 2400, clientHeight: 1350 }, resp: media } },
  { mod: "media", id: "getMedia", m: "GET", p: "/admin/cms/media/{id}", perm: "media.manage", sum: "One media item with usage count.", resp: "ContentMedia", errors: [404], ent: ["content_media", "content_media_usages"], ex: { resp: media } },
  { mod: "media", id: "updateMedia", m: "PATCH", p: "/admin/cms/media/{id}", perm: "media.manage", sum: "Edit alt text and caption.", body: { allOf: [ref("MediaMetaInput"), reasonOnly] }, resp: "ContentMedia", reason: "optional", errors: [404, 422], audit: "media.updated", ent: ["content_media"], ex: { body: { alt: "Sunset over Laboni Point beach", caption: "Cox's Bazar", reason: "" }, resp: { ...media, alt: "Sunset over Laboni Point beach" } } },
  { mod: "media", id: "replaceMediaFile", m: "PUT", p: "/admin/cms/media/{id}/file", perm: "media.manage", sum: "Replace the file, keep the id: every article and page using it shows the new image.", multipart: true, resp: "ContentMedia", reason: "optional", idem: true, errors: [404, 413, 415, 422], audit: "media.replaced", ent: ["content_media"],
    rules: ["Same validation as upload. Bump the `?v=` cache-buster in `url` and every variant.", "Revalidate public tags of published content that uses the media (content_media_usages)."], ex: { body: { file: "(binary)", alt: media.alt, caption: media.caption, clientWidth: 2400, clientHeight: 1350 }, resp: { ...media, url: media.url.replace("v=1", "v=2") } } },
  { mod: "media", id: "deleteMedia", m: "DELETE", p: "/admin/cms/media/{id}", perm: "media.manage", sum: "Delete a media item and its files.", body: reasonOnly, resp: { type: "object", properties: {} }, reason: "required", errors: [404, 409], audit: "media.deleted", ent: ["content_media", "content_media_usages"],
    rules: ["409 `media_in_use` while any article or page draft or published copy references it."], ex: { body: { reason: "Duplicate upload" }, resp: {} } },

  // ---------------------------------------------------------------- public
  { mod: "public", id: "listPublicPages", m: "GET", p: "/public/pages", perm: "public", sum: "Every published page in one language (sitemap, footer links).", q: ["locale"], resp: "PublicContentPage[]", ent: ["content_pages", "content_page_translations"],
    rules: ["Only languages with a published copy; drafts never appear.", "Cache-Control: public, s-maxage=300; tag-based revalidation from the console."], ex: { resp: [{ id: "page_about", kind: "about", slug: "about-us", locale: "en", translation: translation("About Stayverz"), locales: ["en", "bn"], publishedAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z" }] } },
  { mod: "public", id: "getPublicPage", m: "GET", p: "/public/pages/{slug}", perm: "public", sum: "One published page in one language, by its published slug.", q: ["locale"], resp: "PublicContentPage", errors: [404], ent: ["content_pages", "content_page_translations"],
    rules: ["404 when the page, the language or the published copy does not exist (draft, unpublished, archived).", "Returns the published translation only, never the draft."], ex: { resp: { id: "page_about", kind: "about", slug: "about-us", locale: "bn", translation: translation("স্টেভার্জ সম্পর্কে"), locales: ["en", "bn"], publishedAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z" } } },
];

/** Package 1 endpoints whose contract Package 2 extends (no new paths). */
export const CHANGED = [
  { id: "listPosts", m: "GET", p: "/admin/blog/posts", was: "blog.manage", now: "blog.view", change: "Permission lowered to `blog.view`. `status` also accepts `unpublished` and `archived`; archived rows are left out unless asked for. Rows add `featured`, `version`, `hasUnpublishedChanges`, `updatedBy`, `publishedBy`." },
  { id: "getPost", m: "GET", p: "/admin/blog/posts/{id}", was: "blog.manage", now: "blog.view", change: "Returns the working copy with `document`, `featured`, `version`, `hasUnpublishedChanges`, `updatedBy`, `publishedBy`." },
  { id: "createPost", m: "POST", p: "/admin/blog/posts", was: "blog.manage", now: "blog.create", change: "Body adds `document` (ContentDocument, canonical) and `featured`. `content` (legacy Markdown) is required only when `document` is null. `featuredImage.mediaId` references content_media." },
  { id: "updatePost", m: "PUT", p: "/admin/blog/posts/{id}", was: "blog.manage", now: "blog.manage", change: "Now saves the working copy only; the public copy changes only on publish. Body adds `baseVersion` (409 `stale_version`) and `autosave` (no audit entry, merged revision). Response is the article with the new `version`." },
  { id: "setPostStatus", m: "PUT", p: "/admin/blog/posts/{id}/status", was: "blog.publish", now: "per status", change: "Statuses: `published`/`scheduled` → blog.publish (copies the working copy to the public copy), `unpublished` → blog.unpublish, `archived` → blog.delete with a required reason; `draft` is accepted as an alias of `unpublished`. Each change writes a revision and an audit event (`post.published`, `post.unpublished`, `post.archived`)." },
  { id: "getPublicPost", m: "GET", p: "/public/blog/posts/{slug}", was: "public", now: "public", change: "Serves the published copy (never the working copy) and includes `document`. When `document` is null the legacy Markdown `content` is rendered." },
];
