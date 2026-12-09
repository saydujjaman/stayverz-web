# CMS API test cases

Backend acceptance tests for Package 2. IDs `TC-CMS-xx`. Use the Postman collection for requests. Each mutation test also checks the audit row.

## Permissions

| ID | Case | Expected |
|---|---|---|
| TC-CMS-01 | Each endpoint without a token | 401 |
| TC-CMS-02 | Staff without the endpoint's permission (e.g. publish with only `pages.edit`) | 403, `access.denied` audit row |
| TC-CMS-03 | Staff with 2FA pending | 403 `two_factor_required` |
| TC-CMS-04 | `PUT /admin/blog/posts/{id}/status` `archived` with only `blog.publish` | 403 |
| TC-CMS-05 | Saved role with `blog.manage` after migration | also has `blog.view`, `blog.create`, `blog.restore`, `media.manage` |

## Pages

| ID | Case | Expected |
|---|---|---|
| TC-CMS-10 | Create custom page, valid EN only | 201, status draft, version 1, `created` revision, `page.created` audit |
| TC-CMS-11 | Create with duplicate or reserved slug | 409 `slug_taken` / 422 |
| TC-CMS-12 | Save draft with correct `baseVersion` | 200, version +1, public endpoint unchanged |
| TC-CMS-13 | Save draft with stale `baseVersion` | 409, `fieldErrors.version` = current |
| TC-CMS-14 | Two autosaves within 2 min by same editor | one `autosaved` revision, no audit rows |
| TC-CMS-15 | Change slug of system page | 422 `system_slug` |
| TC-CMS-16 | Publish `["en"]` | EN live, BN unchanged; `published` revision; revalidation called |
| TC-CMS-17 | Publish legal page without reason / reason "ok" | 422 `reason_required` |
| TC-CMS-18 | Publish a language with no draft | 422 `missing_translation` |
| TC-CMS-19 | Unpublish all languages | status unpublished; public 404 for both |
| TC-CMS-20 | Archive terms/privacy/refund (also as Super Admin) | 422 `protected_page` |
| TC-CMS-21 | Archive about/contact | 422 `system_page` |
| TC-CMS-22 | Archive and unarchive custom page | archived hidden from default list; unarchive → unpublished |
| TC-CMS-23 | Restore revision | draft = snapshot, version +1, `restored` revision, public unchanged |
| TC-CMS-24 | List filters `status=archived`, `type=bn`, `q=privacy` | correct rows, pagination totals |

## Articles

| ID | Case | Expected |
|---|---|---|
| TC-CMS-30 | Update article (draft) on a published article | public article unchanged; `hasUnpublishedChanges` true |
| TC-CMS-31 | Publish | public shows new content; `post.published` |
| TC-CMS-32 | Unpublish | public 404; draft kept |
| TC-CMS-33 | Archive without reason | 422 `reason_required` |
| TC-CMS-34 | Restore revision on archived article | 409 `archived` |
| TC-CMS-35 | Legacy article (`document` null) public read | renders Markdown `content` |
| TC-CMS-36 | Scheduled article reaches `publishAt` | published copy updated, revalidation called |

## Documents and security

| ID | Case | Expected |
|---|---|---|
| TC-CMS-40 | Unknown node type `script` | 422 `invalid_document` with path |
| TC-CMS-41 | Link `javascript:alert(1)`, `//evil.com`, `data:text/html,…` | 422 |
| TC-CMS-42 | Image `src` `data:image/png;base64,…` | 422 |
| TC-CMS-43 | YouTube node with vimeo URL | 422 |
| TC-CMS-44 | Text containing `<img onerror=…>` | stored as text, rendered escaped |
| TC-CMS-45 | Gallery node in a page document | 422 (article-only) |
| TC-CMS-46 | Unknown attribute `onclick` on paragraph | dropped, save succeeds |
| TC-CMS-47 | Document over 20,000 nodes / depth 25 | 422 |
| TC-CMS-48 | Draft page requested publicly | 404 |

## Media

| ID | Case | Expected |
|---|---|---|
| TC-CMS-60 | Upload 2 MB JPEG | 201, WebP variants, EXIF stripped, server-measured size |
| TC-CMS-61 | Upload PNG renamed `.jpg` | accepted as PNG (sniffed) |
| TC-CMS-62 | Upload SVG, HTML renamed `.png`, PDF | 415 |
| TC-CMS-63 | Upload 11 MB | 413 |
| TC-CMS-64 | Upload 20×20 px or 10000×10000 px | 422 `file_dimensions` |
| TC-CMS-65 | Replace file | same id, `?v=` bumped, usages revalidated |
| TC-CMS-66 | Delete media used in a draft | 409 `media_in_use` |
| TC-CMS-67 | Delete unused media | 200, files removed, `media.deleted` |
| TC-CMS-68 | Media list without `media.manage` | 403 |
| TC-CMS-69 | Same `Idempotency-Key` twice on upload | one media row, same response |
