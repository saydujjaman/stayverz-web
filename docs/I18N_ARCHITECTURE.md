# Multi-language architecture

Status: **frontend implemented.** Every backend endpoint here is **PROPOSED**.
- **Mock mode** (and whenever the backend cannot be reached): the application offers English and Bangla, using the built-in dictionaries and local defaults.
- **Application vs public SEO languages:** the two are kept apart. Admin can add any number of application languages. Public SEO is fixed to English and Bangla (see "Public SEO languages").

## Approach

I built a small typed loader instead of `next-intl`. The app runs with Cache Components and routes by language in `proxy.ts`. A loader of about 300 lines, using `next/root-params` and `"use cache"`, fits that setup directly and adds no dependency.

| Piece | File |
|---|---|
| Language registry (the only list of application languages) | `lib/i18n/registry.ts` |
| Public SEO languages, fixed: `SEO_LOCALES = ["en", "bn"]` | `lib/seo/locales.ts` |
| Cookie name, built-in language details, code format | `i18n/config.ts` |
| Built-in dictionaries, one namespace per feature | `messages/en.json` (source of truth), `messages/bn.json` |
| Typed keys, `{name}` interpolation, merge and fallback | `lib/i18n/translate.ts` |
| Dictionary validation and missing-key report | `lib/i18n/validate.ts`, `npm run i18n:check` |
| Merged dictionary per language (cached, tag `i18n-<code>`) | `lib/i18n/messages.ts`, `lib/api/translation.ts` |
| Server Components: `getI18n()`. Public pages: `getPublicI18n()`. Actions and route handlers: `getRequestI18n()` | `lib/i18n/server.ts` |
| Client Components: `useI18n()`, `useT()` | `lib/i18n/client.tsx` |
| Dates, numbers, BDT and percentages via `Intl` | `lib/i18n/format.ts` |
| Saved preference: cookie and user profile | `lib/i18n/preference.ts`, `lib/api/language.ts`, `features/i18n/actions.ts` |
| Language setting (Account page) | `hooks/use-language.ts`, `features/i18n/components/language-setting.tsx` |

**Rules for components**
- Components use translation keys only. No component lists languages or branches on a language code; the switcher reads the registry.
- Text direction comes from the registry and is set once on `<html dir>`.

## The language registry

`lib/i18n/registry.ts` reads the platform config (`GET /public/platform/config`, cached for minutes) and returns:
- the enabled languages, each with `code`, `nativeName`, `englishName` (the label), `direction` (`ltr` or `rtl`), `dateLocale` and `numberLocale`;
- the application default language.

**Rules**
- English is always present and can never be disabled.
- A code must be a lowercase BCP 47 tag, such as `fr` or `pt-br`.
- An unknown or disabled code falls back to English. English and Bangla stay available to the public pages even if disabled for the application.

**Default application language.** Admin can choose it: it is what dashboards and sign-in show to someone with no saved preference. Public SEO pages ignore it: unprefixed public URLs are always English, and `x-default` is always English.

## How the active language is loaded

1. **Route.** `proxy.ts` picks the language and rewrites to `app/[lang]/...`:
   - application pages: from the `stayverz_locale` cookie, otherwise the application default;
   - public pages: from the URL.
2. **Dictionary.** The root layout builds the dictionary for that one language, in this order: backend dictionary, then the built-in dictionary for that language (en, bn), then English.
   - Cached per language; it can be purged with the `i18n-<code>` tag.
   - Remote dictionaries come from `GET /public/i18n/:code`.
3. **Browser payload.** The browser receives only that merged dictionary, through `I18nProvider`. Inactive languages are never sent.
4. **Fallback.**
   - Every English key is present after the merge, so a missing translation shows the English text.
   - A raw key is never rendered: a key missing even from English renders as empty text, and the types prevent that case.
5. **Formatting.**
   - English keeps the design's formats: `BDT 1,26,545` with en-IN grouping, and en-GB dates.
   - Other languages use their registry Intl locales, for example `৳১,২৬,৫৪৫` in Bangla.
6. **Server-side errors.** The API client sends `Accept-Language`, so backend messages arrive already localized. Errors the frontend creates itself are translated by error code (`errors.<code>`).

**User content is never translated:** listing titles, messages, names, reviews.

## Switching and persistence

- **Switching** happens in Account → Language. A server action:
  - accepts only enabled languages;
  - writes the cookie (one year, `SameSite=Lax`, `Secure` in production, server-readable);
  - saves the choice to the user's profile when signed in (`PUT /me/preferences/language`).
- The client then calls `router.refresh()`: the URL stays the same, there is no full reload, and client state outside the re-rendered server output is kept.
- **Persistence.**
  - The cookie survives refreshes, new tabs and sign-out (it is not sensitive).
  - After sign-in, the language saved in the profile (`GET /me/preferences/language`) replaces the cookie if it is still enabled, so the choice follows the user across devices.
  - In mock mode there is no profile, and the cookie alone applies.

## How Admin manages a language without a deploy (PROPOSED backend)

1. **Create.** `POST /admin/languages` with code, labels, direction and Intl locales. It starts disabled, so nobody sees it yet.
2. **Upload the dictionary.** `PUT /admin/translations/:code` takes the whole dictionary, in the same shape as `messages/en.json`. `PATCH` takes changed keys only, as dotted keys. Import and export as JSON or CSV are also available. Use `POST …/validate` for a dry run.
3. **Validate.** The backend applies the same rules as `lib/i18n/validate.ts`:
   - **missing keys:** allowed, and reported; they show in English until translated;
   - **unknown keys** (not in English): reported and rejected, never silently dropped or applied;
   - **non-text values:** rejected;
   - **placeholder mismatch** (for example `{count}` in English but `{n}` in the translation): rejected;
   - **conflicts** (a key that already has a different translation): reported, and applied only with `overwrite: true`.

   The upload is applied only when the result is valid (`DictionaryValidationResult.applied`).
4. **Activate.** `PUT /admin/languages/:code/status` with `{ enabled: true }`. Optionally `PUT /admin/languages/default`.
5. **Pick-up.** Within the cache lifetime (minutes for config, hours for dictionaries), every translated screen uses the language wherever entries exist, and shows English elsewhere:
   - navigation, buttons, forms and validation, login;
   - Host, Guest and Co-host interfaces, and Admin interfaces when built;
   - dialogs, notifications, loading and error states.

   A purge webhook calling `revalidateTag("i18n-<code>")` can make this immediate (**TBD**).
6. **No frontend change is needed** for the application UI.

**Defence in depth on the frontend.** When merging a backend dictionary, the frontend keeps only text values whose keys exist in English and whose placeholders match. Anything else keeps the built-in or English text, so a bad dictionary cannot break a screen.

**New keys in future development.** Add the key to `en.json` first; the types then require it. Every other language shows English for it until translated.
- `npm run i18n:check` lists missing, unknown and invalid keys in the built-in dictionaries, and fails on invalid ones.
- The admin missing-key report (`GET /admin/translations/:code/missing`) does the same for backend dictionaries.

## Public SEO languages (fixed: English and Bangla)

- `SEO_LOCALES = ["en", "bn"]` in `lib/seo/locales.ts`. It is not derived from the registry.
- SEO helpers (`pageMetadata`, `languageAlternates`, `localizedPath`, sitemaps, JSON-LD) accept only the `SeoLocale` type. Passing a registry language to them is a type error, so registry changes cannot widen public SEO.
- **URLs.**
  - English public URLs are unprefixed and unchanged; Bangla is under `/bn/...`.
  - `/en/...` redirects (308) to the unprefixed URL.
  - Any other language prefix on a public page (`/fr/stays`, or `/ar/stays` for a language Admin enabled) is a real 404.
- **Indexing.** Public pages render and index only in en and bn: canonical URLs, `hreflang` (en, bn, `x-default` = English) and sitemap entries.
  - Pages without Bangla content get no Bangla URL, `hreflang` or sitemap entry.
  - Application languages are never indexed: dashboards are `noindex` and disallowed in robots.
- **Prefixes on application pages.** `/<code>/<application path>` for an enabled application language redirects to the unprefixed path and saves the language in the cookie.

## Proposed endpoints

Application languages. These are separate from public SEO, which takes `?locale=en|bn` on the `/public/seo/*` endpoints.

| Method | Path | Auth | Body | 200 |
|---|---|---|---|---|
| GET | `/public/platform/config` | none | – | `PlatformConfig` (enabled languages, default language, theme) |
| GET | `/public/i18n/:code` | none | – | `RemoteDictionary` (the active dictionary for one language) |
| GET | `/me/preferences/language` | bearer | – | `LanguagePreference` |
| PUT | `/me/preferences/language` | bearer | `LanguagePreference` | 204 |
| GET | `/admin/languages` | admin | – | `AdminLanguage[]` |
| POST | `/admin/languages` | admin | `LanguageInput` | `AdminLanguage` |
| PATCH | `/admin/languages/:code` | admin | `LanguagePatch` (labels, locales, direction) | `AdminLanguage` |
| PUT | `/admin/languages/:code/status` | admin | `LanguageStatusRequest` | `AdminLanguage` (409 for `en` or the default) |
| PUT | `/admin/languages/default` | super admin | `SetDefaultLanguageRequest` | `AdminLanguage[]` |
| DELETE | `/admin/languages/:code` | super admin | – | 204 (never `en`, `bn` or the default) |
| GET | `/admin/translations/:code` | admin | – | `RemoteDictionary` |
| PUT / PATCH | `/admin/translations/:code` | admin | `DictionaryUpload` / `DictionaryPatch` | `DictionaryValidationResult` (422 when invalid) |
| POST | `/admin/translations/:code/validate` | admin | `DictionaryUpload` | `DictionaryValidationResult` (dry run) |
| GET | `/admin/translations/:code/missing` | admin | – | `MissingTranslationReport` |
| GET | `/admin/translations/:code/export?format=json\|csv` | admin | – | file |
| POST | `/admin/translations/:code/import` | admin | multipart file and `overwrite` | `DictionaryValidationResult` |

- **Types:** `types/platform/index.ts` (public and preference) and `types/platform/admin.ts` (admin; `LanguageAdminApi` lists every call).
- **Paths:** `endpoints.platform`, `endpoints.preferences` and `endpoints.adminLanguages` in `lib/api/endpoints.ts`.
- **Translation sources.** Translations are stored and served by the backend. The frontend never calls an external translation service.

## Limitations

- In mock mode, content that comes from the API (screen rows, sample listings, onboarding options, sample assistant replies) stays English. The real backend localizes it through `Accept-Language`.
- **Right-to-left.** RTL languages get `<html dir="rtl">`, and flex layouts mirror. The Figma design has no RTL version, so RTL screens are functional but not design-checked. For example, the desktop top bar is crowded with long RTL labels.
- **Cache pick-up.** A newly enabled language appears after the config cache expires (minutes), or at once with a purge webhook (**TBD**).
