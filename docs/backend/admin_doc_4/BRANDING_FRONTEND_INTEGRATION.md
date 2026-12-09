# Branding — frontend integration (Package 4)

## Layers

| Layer | File |
|---|---|
| Types | `types/branding.ts` (OpenAPI schemas are generated from it) |
| Rules, defaults, resolver, contrast, theme tokens | `lib/branding/rules.ts` |
| Identity validation | `lib/branding/validate.ts` |
| File inspection (mock) | `lib/branding/image-info.ts` |
| Contract | `services/branding-contract.ts` |
| Mock | `services/mock/branding.ts`, `mocks/branding/store.ts` |
| HTTP | `services/http/branding.ts`, paths in `lib/api/endpoints.ts` → `branding` |
| Selection | `services/index.ts` → `brandingService()`, `publicBrandingService()` (mock/api from the existing data-source setting; no new environment variables) |
| Server data | `lib/api/branding.ts` → `brandingApi()`, `getBranding()` |
| Actions | `features/branding/actions.ts` |
| Console | `app/[lang]/admin/branding/page.tsx`, `features/branding/components/*` |
| Upload relay | `app/cms/branding/route.ts` (+ mock-only file route) |

## The resolver

`getBranding()` returns `PublicBranding`: the **published** config with Stayverz default files for empty slots. It is cached (`"use cache"`, `cacheLife("hours")`, tag `branding`) and never throws: if the service fails, the Stayverz defaults are used.

Consumers:

| Consumer | Where | Uses |
|---|---|---|
| Header/sidebar logo | `components/shared/logo.tsx` (client) via `BrandingProvider` in `app/[lang]/layout.tsx` | `logo`, `logoReversed`, `logoCompact`, `displayName` (alt) |
| Theme colours | `lib/api/theme.ts` → `brandThemeTokens(colors)` over the platform theme | `colors` |
| Title template, application name | `generateMetadata` in `app/[lang]/layout.tsx` | `displayName` |
| Favicon, Apple touch icon | same | `favicon`, `appIcon` |
| PWA manifest | `app/manifest.ts` → `/manifest.webmanifest` | `displayName`, `shortName`, `pwaIcon`, `appIcon`, `colors.primary` |
| Default Open Graph image | `generateMetadata` in `app/[lang]/layout.tsx` | `ogImage` |
| Emails | backend templates (`GET /public/branding` → `email`) | `email.logo`, `email.primaryColor`, `email.displayName` |
| Footer | the console preview; the public site has no footer component yet | `logoReversed` |

`Logo` keeps the same props (`href`, `className`, `priority`) and adds an optional `variant`. Every existing caller, including the Host Dashboard shell, is unchanged and shows the published logo automatically.

Default files live in `public/brand/` (the original `stayverz-logo.svg` and `stayverz-mark.svg`, plus derived `stayverz-logo-reversed.svg`, `stayverz-icon-192.png`, `stayverz-icon-512.png`, `stayverz-app-icon-1024.png`, `stayverz-og.png`, `stayverz-email-logo.png`).

## Cache revalidation

- Console publish/rollback → `updateTag("branding")`: header, theme, metadata and manifest change on the next request.
- Draft saves → no revalidation (drafts are never public).
- Changes from outside the console need the backend to call the frontend revalidation hook with tag `branding`.

## Known limits

- Pages that set their own Open Graph block (`lib/seo/metadata.ts`, blog and website pages) keep their own image and still use the configured site name; they do not inherit the default share image. Pages without one inherit it.
- A few role layouts and JSON-LD helpers still read `siteConfig.name` for text (`app/[lang]/host/layout.tsx`, `guest`, `co-host`, `lib/seo/json-ld.ts`). They were left as they are (the Host Dashboard is out of scope); they match while the display name stays "Stayverz". See open question Q4.

## Mock vs API

In mock mode the store starts at the defaults with no published version, persists to `.mock-data/branding.json`, and serves uploaded files from `/cms/branding/{id}/{file}`. In API mode every call goes to the endpoints in BRANDING_API_SPECIFICATION.md and the file route returns 404.
