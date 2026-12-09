# Promo banners — media and public delivery (Package 3)

## Images

- Banner images are items of the Package 2 media library (`content_media`). The console uploads through the existing upload route (`app/cms/media/route.ts` → `POST /admin/cms/media`) or picks from the library. Same validation: JPEG, PNG, WebP, AVIF, GIF by magic bytes, ≤10 MB, EXIF stripped, CDN variants. SVG is not allowed for banners.
- A banner stores `{ mediaId, url, width, height }`. The backend must resolve `url`, `width` and `height` from `content_media` and ignore client values; `data:` URLs and base64 are refused (422 `image`).
- **Desktop image** is required to publish. **Mobile image** is optional; without it phones get the desktop image cropped to the mobile ratio (`object-fit: cover`).
- Each placement declares recommended desktop and mobile sizes. The editor warns, but does not block, when an image is smaller than the placement's recommendation, when there is no mobile image, or when a selected placement is inactive.
- Alt text: required when the banner has no title. When there is a title, the image is decorative (`alt=""`) and the title carries the message.

## Public slot contract

`GET /public/promos/placements/{key}?locale=en&location=coxs-bazar&audience=signed_out`

- 404 for an unknown or inactive placement; `{ placement, banners: [] }` when nothing is live.
- `banners` are live only (published, inside the date window, desktop image present, same locale, audience and location match), ordered priority desc, displayOrder asc, id asc, and capped at `maxActive`.
- `placement` carries the sizes, devices, `mode` and `rotationSeconds` so the frontend can reserve space and rotate.
- `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.

## Frontend rendering (implemented)

`components/promo/promo-slot.tsx` (server) and `components/promo/promo-carousel.tsx` (client):

- **No layout shift:** the box uses CSS `aspect-ratio` from the placement (mobile ratio below 900 px, desktop ratio above) before the image loads. When the slot is empty, unknown or the API fails, nothing is rendered on the server, so there is no empty gap and no shift.
- **Art direction:** `<picture>` with a mobile `<source>` (≤899 px) and the desktop image as `<img>`.
- **Lazy loading:** `loading="lazy"` and `decoding="async"` by default; a placement mounted above the fold can pass `priority` for `loading="eager"` and `fetchpriority="high"`.
- **Devices:** a placement for desktop only is hidden below 900 px, and vice versa.
- **Rotation:** placements with `mode: rotation` and more than one banner cycle every `rotationSeconds`, pause on hover and focus, never auto-rotate under `prefers-reduced-motion`, and have previous/next buttons.
- **Links:** site paths open in the same tab; `https://` links open in a new tab with `rel="noopener sponsored"`.
- **Graceful fallback:** `getPromoSlot` in `lib/api/promo.ts` catches every error and returns null.

## Caching and revalidation

- The frontend caches each slot with `"use cache"`, `cacheLife("minutes")` and tags `public-promos` and `public-promos-{key}`. Start and end times therefore take effect within a few minutes without any job.
- Console actions (save, publish, unpublish, archive, bulk, placement save) call `updateTag("public-promos")` so changes appear at once.
- Changes made outside the console need the frontend revalidation hook proposed in Package 2 `CMS_OPEN_QUESTIONS.md` Q1 (tags as above).

## Where slots are mounted today

The frontend has no public homepage or search page yet (`/` redirects). Slots are mounted on the public pages that exist:

| Placement | Page |
|---|---|
| `destination_pages` | `/stays/{district}` (with `location` = district slug) and `/categories/{category}` |
| `listing_details` | `/rooms/{slug}`, below the amenities |

`homepage_hero`, `homepage_promo`, `homepage_offers`, `search_top` and `search_inline` are defined and manageable, and will render as soon as those pages exist: mount `<PromoSlot placement="homepage_hero" locale={locale} priority />`.
