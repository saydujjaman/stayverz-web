# CMS database design (Package 2)

Conceptual design in the style of Package 1 `ADMIN_DATABASE_DESIGN.md` (PostgreSQL types; adapt to the chosen database). Only genuinely new structures are listed. Reused unchanged from Package 1: `admin_accounts` (editors, publishers), `admin_audit_log` (all CMS audit events), `blog_categories`, `blog_authors`, `blog_tags`/tag join. No `ContentCategory`/`ContentTag` tables are needed: pages have no taxonomy and articles keep the Package 1 taxonomy.

## Entity overview

```
blog_posts (Package 1, extended) ─┐
                                  ├─< content_revisions >── admin_accounts (editor)
content_pages ─< content_page_translations
      │                                   
      └──────────────────────────< content_revisions
content_media ─< content_media_usages >── (blog_posts | content_pages)
admin_audit_log (Package 1) ── target_type in ('post','page','media')
```

## `blog_posts` — columns added (Package 1 table)

| Column | Type | Notes |
|---|---|---|
| `document` | jsonb null | Working copy ContentDocument `{schemaVersion, doc}`. Null for legacy Markdown-only articles. |
| `featured` | boolean not null default false | Featured on the blog index. |
| `version` | integer not null default 1 | Optimistic concurrency; +1 on every working-copy change. |
| `published_snapshot` | jsonb null | The public copy (a full BlogPostInput) as of the last publish. Public reads use only this. |
| `has_unpublished_changes` | boolean not null default false | Working copy differs from `published_snapshot`. |
| `featured_media_id` | text null FK → content_media.id on delete restrict | Hero image reference (the URL stays in `featured_image` for reads). |
| `updated_by` | text null FK → admin_accounts.id | Last editor. |
| `published_by` | text null FK → admin_accounts.id | Last publisher. |
| `status` | enum extended | `draft`, `scheduled`, `published`, `unpublished`, `archived` (adds the last two). |

Migration: existing published/scheduled rows get `published_snapshot` = their current content so nothing visible changes; `document` stays null (rendered from Markdown) until first edited in the new editor.

Indexes: `(status, locale, updated_at desc)`; partial `(locale) where featured and status = 'published'`.

## `content_pages`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | e.g. `page_about`, `page_01JF…` |
| `kind` | enum `about`,`contact`,`terms`,`privacy`,`refund`,`custom` | System kinds are seeded, unique (partial unique index on kind where kind <> 'custom'). |
| `slug` | text not null | Draft slug. Lowercase a-z0-9 and hyphens, ≤90. |
| `published_slug` | text null | Slug of the public copy; public lookups use this. Unique where not null. |
| `protected` | boolean not null | True for terms, privacy, refund. Set by seed, never by API. |
| `status` | enum `draft`,`published`,`unpublished`,`archived` | Derived: published when any language is live. |
| `version` | integer not null default 1 | Optimistic concurrency. |
| `created_at`, `updated_at` | timestamptz | |
| `updated_by`, `published_by` | text FK → admin_accounts.id | |
| `published_at` | timestamptz null | Last publish. |
| `archived_at` | timestamptz null | Soft delete. |

Constraints: unique `slug` among non-archived pages; `check (not (protected and archived_at is not null))`.

## `content_page_translations`

One row per page × language × copy.

| Column | Type | Notes |
|---|---|---|
| `page_id` | text FK → content_pages.id on delete cascade | |
| `locale` | enum `en`,`bn` | Public SEO languages only (Package 1 rule). |
| `copy` | enum `draft`,`published` | |
| `title` | text ≤140 not null | |
| `summary` | text ≤300 | |
| `document` | jsonb not null | ContentDocument. |
| `meta_title` ≤120, `meta_description` ≤320, `og_image` (https URL), `robots_index` boolean | | |
| `updated_at` | timestamptz | |

Primary key `(page_id, locale, copy)`. "Unpublished changes" for a language = draft row differs from published row (compare a stored content hash).

## `content_revisions`

Append-only history for both entities.

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | |
| `entity` | enum `article`,`page` | |
| `entity_id` | text | blog_posts.id or content_pages.id (no FK; history survives soft delete). |
| `number` | integer | 1, 2, 3… per entity. Unique `(entity, entity_id, number)`. |
| `kind` | enum `created`,`draft_saved`,`autosaved`,`published`,`unpublished`,`restored`,`archived` | |
| `locale` | enum null | Language concerned. |
| `editor_id` | text FK → admin_accounts.id | |
| `snapshot` | jsonb | Full ContentPageInput or BlogPostInput at that point. |
| `changes` | text[] | Changed field paths, e.g. `{en.title,en.document}`. |
| `note` | text ≤500 | Reason or "#12" for restores. |
| `created_at` | timestamptz | |

Index `(entity, entity_id, created_at desc)`. Autosaves by the same editor within 2 minutes update the latest `autosaved` row instead of inserting.

Retention: keep every `published`, `unpublished`, `restored` and `archived` revision forever (legal evidence, especially for protected pages). Keep `draft_saved` for 2 years; `autosaved` for 90 days, always keeping the newest 20 per entity.

## `content_media`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | e.g. `med_7f3a` |
| `kind` | enum `image` | Video is embedded (YouTube), not uploaded. |
| `storage_key` | text | Private original object key. |
| `filename` | text ≤200 | Sanitised original name. |
| `mime_type` | text | Detected from bytes. |
| `size_bytes` | integer | |
| `width`, `height` | integer | Measured by the server. |
| `alt` ≤250, `caption` ≤300 | text | |
| `variants` | jsonb | `{thumb, medium, large}` public URLs. |
| `file_version` | integer | Bumped on replace; appended as `?v=`. |
| `checksum_sha256` | text | Duplicate detection (optional). |
| `created_by` | FK admin_accounts | |
| `created_at`, `updated_at` | timestamptz | |

Index `(created_at desc)`, trigram index on `filename || alt || caption` for search.

## `content_media_usages`

Maintained on every draft save and publish by scanning the document (figure/mediaText `mediaId`, gallery images, featured image).

| Column | Type |
|---|---|
| `media_id` | FK → content_media.id on delete restrict |
| `entity` | enum `article`,`page` |
| `entity_id` | text |
| `copy` | enum `draft`,`published` |

Primary key `(media_id, entity, entity_id, copy)`. Delete is refused while any row exists (409 `media_in_use`); `usageCount` = distinct entities.

## Audit relationships

No new audit table. Each CMS mutation inserts one `admin_audit_log` row (Package 1) with `target_type` `post`, `page` or `media`, the target id and label, the actor, reason and `changes`. The audit log is the "who and why"; `content_revisions` is the "what it looked like".
