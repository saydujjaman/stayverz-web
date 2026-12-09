# Promo banners — frontend integration guide (Package 3)

## Layers

| Layer | File | Role |
|---|---|---|
| Types | `types/promo.ts` | DTOs; the OpenAPI schemas are generated from this file. |
| Contract | `services/promo-contract.ts` | `PromoService` (admin) and `PublicPromoService` (public). |
| Mock | `services/mock/promo.ts`, `mocks/promo/*` | Development store with seed data, de-duplicating tracker, audit entries. |
| HTTP | `services/http/promo.ts` | Calls the endpoints in this package through `apiRequest` (`lib/api/client.ts`). |
| Endpoints | `lib/api/endpoints.ts` → `promo` | Every path in one place. |
| Selection | `services/index.ts` → `promoService()`, `publicPromoService()` | `mock` or `api` from `serverEnv.dataSource` (Package 1 `ADMIN_ENVIRONMENT_VARIABLES.md`). No new environment variables. |
| Server data | `lib/api/promo.ts` | `promoApi()` for the console; `getPromoSlot()` cached for the public site. |
| Validation | `lib/promo/validate.ts` | Same rules as the backend, used by server actions and the mock. |
| Actions | `features/promo/actions.ts` | Server actions: permission check, validation, error mapping, cache revalidation. |
| Console | `app/[lang]/admin/promos/**`, `features/promo/components/*` | List, editor, placements, analytics. |
| Public | `components/promo/*`, `app/promo/events/route.ts` | Renderer and tracking relay. |

## Switching to the real API

1. Implement the endpoints in `PROMO_BANNER_API_SPECIFICATION.md`.
2. Set the existing data-source variable to `api` (Package 1 integration guide). Nothing else changes in the frontend.
3. Run the test cases in `PROMO_BANNER_TEST_CASES.md`.

`services/http/promo.ts` validates response shapes and maps 404 on `getBanner` and the public slot to `null`. Error codes become console messages in `features/promo/actions.ts`:

| API error | Console message key |
|---|---|
| 409 `stale_version` | `cms.errors.staleVersion` |
| 422 `image_required` | `promo.errors.imageRequired` |
| 422 `placement_required` | `promo.errors.placementRequired` |
| 409 `key_taken` | `promo.errors.keyTaken` |
| 422 `key_in_use` | `promo.errors.keyInUse` |
| 422 field errors | `admin.validation.{code}` per field |

## Mounting a slot

```tsx
import { PromoSlot } from "@/components/promo/promo-slot";

<PromoSlot placement="homepage_hero" locale={locale} priority />
<PromoSlot placement="destination_pages" locale={locale} location={district.slug} className="mt-8" />
```

The component renders nothing when there is nothing to show. Use `priority` only above the fold.

## Proxy

`proxy.ts` excludes `promo/` from the locale proxy so `/promo/events` reaches its route handler directly.

## Local testing

1. `npm run dev`, sign in as the Super Admin demo account, open **Marketing → Promo Banners**.
2. Edit "Winter beach escapes", change the title, save: `/stays/coxs-bazar` shows it at once.
3. Scroll the banner into view on `/stays/coxs-bazar`, wait a second, then reload **Analytics**: today's impressions grow by one (only once per 30 minutes per tab).
4. Unpublish the banner: the slot disappears from the public page without leaving a gap.
