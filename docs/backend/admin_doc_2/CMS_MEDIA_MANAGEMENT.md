# CMS media management

The backend owns file validation, storage, image processing and delivery. The frontend never stores images inside content: documents hold a media **id** and its **URL**, never base64 or `data:` URLs (the document validator rejects them).

## Upload flow

```
Editor (browser) ──XHR multipart, progress──▶ Next.js route POST /cms/media
   (same-origin check, staff session, media.manage)
        │ STAYVERZ_API_MODE=api                         │ mock
        ▼                                               ▼
POST {API}/api/v1/admin/cms/media (multipart)     development store (.mock-data/cms-media)
        │
        ▼ validate → strip metadata → variants → store → ContentMedia JSON
```

The browser posts to the console's own route handler (`app/cms/media/route.ts`) so the staff token never leaves the server and upload progress still works. In API mode that handler only forwards to the backend; **it never simulates success**. A failed backend upload is shown as a failure with a retry button.

## Validation (backend, authoritative)

| Rule | Value | Error |
|---|---|---|
| Allowed types (by magic bytes, not extension/header) | JPEG, PNG, WebP, AVIF, GIF | 415 `file_type` |
| SVG | Refused for content media (script risk). Branding SVGs are a separate package. | 415 `file_type` |
| Max size | 10 MB | 413 `file_too_large` |
| Dimensions | each side ≥ 32 px, total ≤ 40 megapixels | 422 `file_dimensions` |
| Decodability | Must decode fully (no truncated/polyglot files) | 422 `file_unreadable` |
| Alt text | ≤ 250 chars | 422 |
| Caption | ≤ 300 chars | 422 |
| Rate | 60 uploads per staff member per 10 minutes | 429 |

The frontend repeats the type and size checks for fast feedback and sends browser-measured `clientWidth`/`clientHeight`; the backend measures again and its values win.

## Processing

1. Re-encode (do not pass the original bytes through): strips EXIF, GPS and embedded profiles except sRGB.
2. Respect EXIF orientation before stripping.
3. Variants as WebP: `thumb` 320 w, `medium` 960 w, `large` 1920 w (never upscale). GIF: first frame for variants, original kept for `url` if animated.
4. `url` = the best delivery URL (large variant, or original for animated GIF).
5. Store the original in private storage; variants in public storage behind the CDN.

## Delivery

- URLs are absolute CDN URLs with a cache-buster: `https://cdn.styverze.com/media/{id}/{name}.webp?v={file_version}`.
- `Cache-Control: public, max-age=31536000, immutable` (the `?v=` changes on replace).
- `X-Content-Type-Options: nosniff`, correct `Content-Type`.
- Add the CDN host to the frontend `images`/CSP configuration when known (CMS_OPEN_QUESTIONS.md).

## Replace

`PUT /admin/cms/media/{id}/file` keeps the id, bumps `file_version`, regenerates variants and updates `url`. Every document that references the id shows the new file after its next render. The backend must revalidate the public caches of published content using the media (`content_media_usages`, CMS_PUBLIC_RENDERING_AND_SEO.md).

## Delete

`DELETE /admin/cms/media/{id}` with a reason. Refused with 409 `media_in_use` while any draft or published copy of an article or page references it. On success delete the variants and original (or move to a 30-day cold bucket), audit `media.deleted`.

## Metadata

`PATCH /admin/cms/media/{id}` edits `alt` and `caption`. Documents carry their own alt/caption per use (a figure can override); the library value is the default when inserting.

## Galleries

Galleries are document nodes (`gallery` with `layout` grid2/grid3/mosaic and up to 24 `images` items `{mediaId, src, alt, caption}`), ordered by array position. Reordering is a document change; no gallery table is needed.

## Featured / hero and Open Graph images

- Articles: `featuredImage = { url, alt, mediaId }`; `featured_media_id` keeps the reference (usage tracking).
- Open Graph: an absolute https URL in `seo.ogImage` (articles) or `translations.{locale}.seo.ogImage` (pages); usually a media URL picked in the library. Recommended 1200×630.

## YouTube embeds

Not uploaded. The document stores the YouTube URL; validators accept only youtube.com/youtu.be video ids, and renderers use `https://www.youtube-nocookie.com/embed/{id}` in an iframe with `loading="lazy"`, `referrerpolicy="strict-origin-when-cross-origin"` and no extra permissions.

## Mock mode (development only)

`services/mock/cms.ts` validates with the same rules (magic-byte sniffing), stores bytes in memory and `.mock-data/cms-media/`, and serves them through `app/cms/media/[id]/[file]/route.ts`, which returns 404 in API mode. There is no image processing or variants in mock mode: all variant URLs point at the original.
