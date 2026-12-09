import type { BulkResult, ListQuery, MutationContext, Page } from "@/types/admin";
import type { ContentLocale } from "@/types/cms";
import type { PromoAnalytics, PromoAnalyticsQuery, PromoBanner, PromoBannerInput, PromoEvent, PromoPlacement, PromoPlacementInput, PromoState, PublicPromoSlot } from "@/types/promo";

/*
 * Promo banners and placements (Documentation Package 3). Two
 * implementations: services/mock/promo.ts (development sample data) and
 * services/http/promo.ts (the Node.js API,
 * docs/backend/admin_doc_3/PROMO_BANNER_API_SPECIFICATION.md).
 */

export type PromoBulkAction = "publish" | "unpublish" | "archive";

export interface PromoService {
  banners: {
    /** Filters: q, status (derived statuses, comma-separated), type (locale), role (placement key), sort, dir. */
    list(query: ListQuery & { campaign?: string }): Promise<Page<PromoBanner>>;
    get(id: string): Promise<PromoBanner | null>;
    /** Always a draft. */
    create(input: PromoBannerInput, ctx: MutationContext): Promise<PromoBanner>;
    /** 409 `stale_version` when `baseVersion` is not current. */
    update(id: string, input: PromoBannerInput, baseVersion: number, ctx: MutationContext): Promise<PromoBanner>;
    /** A draft copy named "… (copy)". */
    duplicate(id: string, ctx: MutationContext): Promise<PromoBanner>;
    /** publish needs an image and a placement (422); unpublish → draft; archive hides it. */
    setState(id: string, state: PromoState, ctx: MutationContext): Promise<PromoBanner>;
    bulk(ids: string[], action: PromoBulkAction, ctx: MutationContext): Promise<BulkResult[]>;
    campaigns(): Promise<string[]>;
  };
  placements: {
    list(): Promise<PromoPlacement[]>;
    /** Super Admin only (promos.placements). id "new" creates. Key unique (409 `key_taken`). */
    save(id: string, input: PromoPlacementInput, ctx: MutationContext): Promise<PromoPlacement>;
  };
  analytics(query: PromoAnalyticsQuery): Promise<PromoAnalytics>;
}

/** Public delivery and tracking. Must not read cookies, so slots can be cached. */
export interface PublicPromoService {
  /** Live banners for one placement, ordered and capped at maxActive; null when the placement is unknown or inactive. */
  slot(placement: string, locale: ContentLocale, context: { location?: string; audience?: "signed_out" | "guests" | "hosts" }): Promise<PublicPromoSlot | null>;
  /** Batch of impressions and clicks; the backend de-duplicates (PROMO_BANNER_ANALYTICS.md). */
  track(events: PromoEvent[]): Promise<{ accepted: number }>;
}
