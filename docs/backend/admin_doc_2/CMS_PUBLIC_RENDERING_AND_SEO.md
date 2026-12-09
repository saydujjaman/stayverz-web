# CMS public rendering and SEO

## Routes

| Content | English URL | Bangla URL | Source |
|---|---|---|---|
| Blog index | `/blog` | `/bn/blog` | `GET /public/blog/posts?locale=` (Package 1) |
| Article | `/blog/{slug}` | `/bn/blog/{slug}` | `GET /public/blog/posts/{slug}` (Package 1, extended) |
| Website page | `/pages/{slug}` | `/bn/pages/{slug}` | `GET /public/pages/{slug}?locale=` (new) |

- Existing blog URLs are unchanged. Website pages had no public routes before, so `/pages/{slug}` is new; system slugs are `about-us`, `contact-us`, `terms-and-conditions`, `privacy-policy`, `cancellation-and-refund-policy`. Short aliases such as `/terms` are an open question (CMS_OPEN_QUESTIONS.md).
- Public SEO languages are **English and Bangla only** (`lib/seo/locales.ts`). Languages added in the admin language manager never create public routes, sitemap entries or hreflang.
- Only the **published copy** is ever served. Drafts, unpublished languages, archived pages and unknown slugs return a real **404** status (the proxy checks existence first via `seoPageExists`, kind `staticPage`).

## Rendering

- Server Components only: `app/[lang]/(public)/pages/[slug]/page.tsx` and `app/[lang]/(public)/blog/[slug]/page.tsx` render the document with `components/content/rich-content.tsx`. No editor code and no Tiptap package is loaded on public pages (the editor is a lazily loaded client chunk used only in the console).
- Articles with `document = null` render their legacy Markdown body as before.
- Images: native `<img>` with `loading="lazy"`, width/height where known, alt text; the hero uses `fetchpriority="high"`.
- YouTube: privacy-enhanced `youtube-nocookie.com` iframe, lazy.
- Table of contents: generated from the document's headings with stable ids.

## Metadata

| Field | Website page | Article |
|---|---|---|
| `<title>` | `seo.metaTitle` or title, `· Stayverz` | as Package 1 |
| description | `seo.metaDescription` or summary | as Package 1 |
| canonical | absolute URL of this language | `seo.canonicalUrl` or own URL |
| hreflang | each published language + `x-default` (English) | each published translation + `x-default` |
| Open Graph / Twitter | `og:type=website`, `seo.ogImage` | `og:type=article`, OG fields, published/modified time, tags |
| robots | `seo.robotsIndex` | `seo.robotsIndex`, `seo.robotsFollow` |
| JSON-LD | BreadcrumbList | BlogPosting/Article/NewsArticle (+ BreadcrumbList) |

## Sitemap

`/sitemap/pages.xml` (new) lists published, indexable pages per language with hreflang alternates. `/sitemap/blog.xml` is unchanged. Thin or noindex pages are left out.

## Caching and revalidation

| Data | Cache | Tags |
|---|---|---|
| `getPublicPage(slug, locale)` | `use cache`, `cacheLife("hours")` | `public-pages`, `public-pages-{slug}` |
| `getPublicPages(locale)` | same | `public-pages` |
| Public blog (Package 1) | `cacheLife("minutes")` | `public-blog`, `public-blog-{slug}` |

- Publishing or unpublishing from the console revalidates these tags immediately (server actions call `updateTag`). Saving a draft does **not** touch public caches.
- Changes made outside the console (backend timers for scheduled articles, media replacement, bulk edits) need the backend to call a frontend revalidation endpoint. That endpoint does not exist yet; the proposed contract is in CMS_OPEN_QUESTIONS.md (Q1), consistent with Package 1 ADMIN_INTEGRATION_GUIDE.md § 6.
- The proxy's existence check is memoised for up to 5 minutes per server instance, so a page published for the first time can 404 for up to 5 minutes on an instance that checked it before. Revalidation should also clear that memo (same open question).
- Backend responses for `/public/pages*`: `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`; never cache 404s for more than 60 s.
