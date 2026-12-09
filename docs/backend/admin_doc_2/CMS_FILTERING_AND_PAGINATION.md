# CMS filtering and pagination

Lists follow Package 1 `ADMIN_FILTERING_AND_PAGINATION.md`: `page` (1-based), `pageSize` (default 20, max 100), `sort`, `dir`, response `{ items, total, page, pageSize }`, comma-separated multi-values, unknown parameters ignored, values trimmed.

## GET /admin/cms/pages

| Parameter | Values | Behaviour |
|---|---|---|
| `q` | text ≤120 | Case-insensitive match on slug, English title, Bangla title (draft copy). |
| `status` | `draft`,`published`,`unpublished`,`archived` (comma-separated) | Without it, archived pages are excluded. |
| `type` | `en` or `bn` | Pages that have a draft in that language (the console's language filter). |
| `sort` | `updatedAt` (default), `title`, `createdAt` | |
| `dir` | `desc` (default), `asc` | |

Rows are `ContentPageSummary` (no documents): `draftLocales`, `publishedLocales`, `unpublishedChanges`, `updatedAt`, `updatedBy`, `publishedAt`. The console shows last-updated date and editor from these.

## GET /admin/cms/media

| Parameter | Values | Behaviour |
|---|---|---|
| `q` | text ≤120 | Filename, alt text, caption. |
| `sort` | `createdAt` (default), `updatedAt` | |
| `page`, `pageSize` | | The console uses 24 per page in the library and 24 in the picker. |

## GET /admin/blog/posts (Package 1, extended)

`status` also accepts `unpublished` and `archived`. Archived rows appear only when `status` includes `archived`. Other filters unchanged (`type` = locale, `role` = category).

## Revision lists

`GET …/revisions` returns all summaries newest first without pagination (snapshots excluded). If an entity exceeds 500 revisions, return the newest 500 and add `X-Total-Count`.
