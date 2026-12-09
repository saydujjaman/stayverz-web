# SEO architecture

Status: **route, data and metadata architecture are implemented; the page designs are not.** There are no approved public or guest page designs yet. The public pages render plain semantic content from data (headings, text, internal links, structured data) with no visual design of their own. **They are waiting for the guest designs**, which will replace their bodies without changing URLs, metadata or data flow.

## Routes

All under `app/[lang]/(public)/`. **Public SEO supports only English and Bangla**, fixed in code as `SEO_LOCALES = ["en", "bn"]` (`lib/seo/locales.ts`), never derived from the Admin-managed language registry:

- English URLs have no prefix and are unchanged; Bangla uses `/bn/...` (for example `/bn/stays/coxs-bazar`). `proxy.ts` rewrites to the `[lang]` segment, and `/en/...` redirects to the unprefixed URL.
- Any other language prefix on a public page (`/fr/stays`, or `/ar/stays` even when Admin enabled Arabic for the application) is a real 404, and public pages rendered under another `[lang]` call `notFound()` (`getPublicI18n`).
- SEO helpers accept only the `SeoLocale` type, so an application language cannot reach canonicals, hreflang, sitemaps or JSON-LD.

Details: [I18N_ARCHITECTURE.md](I18N_ARCHITECTURE.md).

| URL | File | Content |
|---|---|---|
| `/stays` | `stays/page.tsx` | All districts |
| `/stays/[district]` | `stays/[district]/page.tsx` | One district: its areas and listings |
| `/stays/[district]/[area]` | `stays/[district]/[area]/page.tsx` | One area: its listings |
| `/categories` | `categories/page.tsx` | All kinds of stay |
| `/categories/[category]` | `categories/[category]/page.tsx` | One kind: its listings |
| `/rooms/[slug]` | `rooms/[slug]/page.tsx` | One listing |
| `/blog` | `blog/page.tsx` | Published articles in that language |
| `/blog/[slug]` | `blog/[slug]/page.tsx` | One article: meta from its SEO fields, canonical, hreflang to its translation, Open Graph, robots, Article and Breadcrumb JSON-LD |

Blog articles are written in the Admin console in English or Bangla only. Drafts, and scheduled articles before their time, are never returned by the public blog service, so they 404 and stay out of the sitemap. Public blog data is cached with the `public-blog` tag, purged when an article is published, unpublished or deleted.

URL patterns live in one place, `lib/seo/urls.ts` (`seoPaths`), used by links, canonicals, JSON-LD and the sitemap. The existing root `/` still sends visitors to sign in or to their dashboard; a public home page waits for its design. No existing routes conflicted.

## Rendering and caching

- Nothing is generated per item at build time: the only `generateStaticParams` is the root layout's list of languages (`en`, `bn`), so there are no thousands of pages at build and no API calls during `next build`.
- With Cache Components, each page awaits `params` inside `<Suspense>`, renders on the first visit and is then served from cache.
- Data comes from `lib/api/seo.ts`, whose functions use `"use cache"` with `cacheLife("hours")` (locations and categories lists: `"days"`) and `cacheTag` (`seo-locations`, `seo-categories`, `seo-listings`, `seo-listing-<slug>`, `seo-sitemap-<segment>`). This is the Cache Components replacement for `revalidate`. A backend webhook can later call `revalidateTag` to purge on change (**TBD**).
- Public data calls are unauthenticated and never read cookies, so they are cacheable.
- Unknown slugs return a real **404**. With Cache Components the prerendered shell commits to 200 before a page can call `notFound()`, so `proxy.ts` checks first: it reads the path (`lib/seo/resolve.ts`), asks `seoPageExists` in `lib/api/seo.ts` (the same detail endpoints; answers kept in memory for 5 minutes per server), and rewrites unknown or badly encoded slugs to an unmatched path, which renders the 404 page with status 404. If that lookup fails (API down), the request continues and the page's own `notFound()` still applies. A cache purge should also restart or wait out that 5-minute memo (**TBD** with the purge webhook).

## Metadata

`lib/seo/metadata.ts` → `pageMetadata({ title, description, path, locale, locales, imageUrl })`: localized title (with the site template) and description, a canonical URL per language, `hreflang` alternates for en and bn when the item exists in them, plus `x-default` (always English), Open Graph (with `og:locale`) and Twitter cards. Unknown slugs get `noindex`. Role areas, sign-in and internal routes already send `noindex` and are disallowed in robots.

## Structured data (JSON-LD)

`lib/seo/json-ld.ts`, rendered by `components/seo/json-ld.tsx` (escaped so it cannot close the script tag):

- `BreadcrumbList` on every page.
- `Place` with `PostalAddress` (region, country BD) on district and area pages.
- `ItemList` of listings on location and category pages.
- `LodgingBusiness` on listing pages, with address, optional geo, amenities, `Offer` (price in BDT) and `AggregateRating` only when there are reviews. Nothing is invented: fields the API does not send are left out.

## Sitemaps and robots

- Each page is listed once per SEO language (en, bn) it exists in, with `hreflang` alternates; pages missing a Bangla translation have no Bangla entry. Application languages never appear.
- `app/sitemap.ts` with `generateSitemaps`: `/sitemap/locations.xml`, `/sitemap/categories.xml`, `/sitemap/listings.xml`, `/sitemap/blog.xml` (published, indexable, self-canonical articles only). Built on request from cached API data (`GET /public/seo/sitemap/:segment`).
- Each file holds at most 50,000 URLs. **TBD:** when listings pass that, the backend reports a count and the listings segment splits into `listings-0`, `listings-1`, … .
- `app/robots.ts`: allows everything public; disallows `/host/`, `/co-host/`, `/admin/`, `/super-admin/`, `/guest/`, `/login`, `/session/refresh`, `/ai/`; lists the four sitemaps.

## Data contract

`types/seo/index.ts` (each item carries `locales`); endpoints in `API_CONTRACT.md` section 7, called with `?locale=`. Sample data: `mocks/public/seo.ts` (three listings, two districts, two categories; no photos because usage rights are not confirmed).

## Open decisions (TBD)

Guest page designs; public home page; slug rules (Bangla transliteration, uniqueness, redirects when a slug changes: proposed 301 via a backend redirect map); listing image rights and CDN; sitemap pagination; cache purge webhook.
