# Branding — file rules and media security (Package 4)

Brand files are uploaded through `POST /admin/branding/assets` (the console's same-origin relay is `app/cms/branding/route.ts`) and stored with the existing media service. Files are never stored or sent as base64.

## Per-slot rules

The same table is used by the console (`lib/branding/rules.ts` → `BRAND_ASSET_RULES`), the development mock and, as a contract, the backend.

| Slot | Types | Max size | Minimum (raster) | Shape | Recommended | Default file |
|---|---|---|---|---|---|---|
| `logo` | SVG, PNG, WebP | 512 KB | 120 × 24 | any | 500×112 or SVG | `/brand/stayverz-logo.svg` |
| `logo_reversed` | SVG, PNG, WebP | 512 KB | 120 × 24 | any | 500×112 or SVG | `/brand/stayverz-logo-reversed.svg` |
| `logo_compact` | SVG, PNG, WebP | 256 KB | 64 × 64 | square | 256×256 or SVG | `/brand/stayverz-mark.svg` |
| `favicon` | SVG, PNG | 128 KB | 32 × 32 | square | SVG or 64×64 PNG | `/brand/stayverz-mark.svg` |
| `pwa_icon` | PNG | 512 KB | 512 × 512 | square | 512×512 | `/brand/stayverz-icon-512.png` |
| `app_icon` | PNG | 1 MB | 1024 × 1024 | square | 1024×1024 | `/brand/stayverz-app-icon-1024.png` |
| `splash_logo` | SVG, PNG, WebP | 512 KB | 256 × 64 | any | SVG or 1024 wide | `/brand/stayverz-logo.svg` |
| `og_logo` | PNG, WebP | 1 MB | 1200 × 630 | any | 1200×630 | `/brand/stayverz-og.png` |
| `email_logo` | PNG | 200 KB | 200 × 40 | any | 500×112 | `/brand/stayverz-email-logo.png` |

Square: width and height within 1 %. Raster maximum 8000 × 8000. SVG has no minimum size (it scales) but must declare width/height or a viewBox; square slots check the viewBox ratio. OG and email images exclude SVG because social networks and most email clients do not render it.

## Checks the backend must perform

1. **Type by content**, never by extension or `Content-Type`: PNG signature, RIFF/WEBP header, or an XML document whose root element is `<svg>`. Anything else: 415 `file_type`. The type must be allowed for the slot.
2. **Size** per slot: 413 `file_too_large`. The relay also rejects bodies over 1 MB + 64 KB before parsing.
3. **Dimensions** measured by the server: 422 `file_dimensions`.
4. **SVG safety** (below): 422 `svg_unsafe`.
5. **Raster cleaning:** re-encode or strip metadata (EXIF, XMP, text chunks) from PNG and WebP.
6. Compute `sha256`; store via the media service; return a CDN URL with a `?v=` cache-buster.

## SVG sanitising

SVG is a document format and can carry scripts. The backend must parse it with a hardened XML parser (no external entities, no DTD) and apply an **allow-list** sanitiser (for example DOMPurify with the SVG profile in a server DOM, or an equivalent library):

- Refuse, do not silently clean: `<script>`, any `on*` attribute, `javascript:` or `data:` URLs, `<foreignObject>`, `<iframe>`/`<embed>`/`<object>`, `<!DOCTYPE>`/`<!ENTITY>`, `href`/`xlink:href` to anything but a local `#fragment`, CSS `url()` pointing outside the document, `@import`. Refusing makes the problem visible to the uploader; the console explains how to export a plain SVG.
- Allow-list elements: `svg, g, path, rect, circle, ellipse, line, polyline, polygon, text, tspan, defs, linearGradient, radialGradient, stop, clipPath, mask, use (local href only), title, desc, style (no @import/url())`.
- Re-serialise the cleaned tree and store that, not the original bytes.

The development mock (`lib/branding/image-info.ts`) applies the "refuse" list only; it does not sanitise. That is acceptable for development and **not** a substitute for the backend sanitiser.

## Delivery headers

Serve brand files from the CDN/storage domain with:

- `Content-Type` from the stored type, `X-Content-Type-Options: nosniff`.
- For SVG: `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` so that, even if a script slipped through, opening the file directly runs nothing. (The development route `app/cms/branding/[id]/[file]` sends the same headers and returns 404 outside mock mode.)
- Long cache (`max-age=31536000, immutable`) because every replacement gets a new URL or `?v=`.

The public site loads brand files with `<img>` / `<link rel=icon>`, which never executes SVG scripts; the sandbox CSP covers direct navigation to the file.

## Permissions and origin

Upload needs `branding.upload`. The relay checks the staff session, the `Origin` header (same origin only) and the size before forwarding. The backend checks the permission again.

## Retention

Files referenced by any revision (published or draft) are never deleted, so rollback always has its files. Uploads that no revision or draft references may be removed by a backend cleanup job after 30 days (BRANDING_DATABASE_DESIGN.md).
