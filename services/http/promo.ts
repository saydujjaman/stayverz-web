import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse, type Validator } from "@/lib/api/schema";
import type { BulkResult, MutationContext, Page } from "@/types/admin";
import type { PromoAnalytics, PromoBanner, PromoPlacement, PublicPromoSlot } from "@/types/promo";
import type { PromoService, PublicPromoService } from "../promo-contract";

/*
 * Promo banners over the Node.js API (Package 3, PROPOSED endpoints in
 * docs/backend/admin_doc_3/PROMO_BANNER_API_SPECIFICATION.md).
 */

const e = endpoints.promo;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shaped<T>(...keys: string[]): Validator<T> {
  return (value): value is T => isRecord(value) && keys.every((key) => key in value);
}

const banner = shaped<PromoBanner>("id", "internalName", "state", "status", "version", "placements");
const placement = shaped<PromoPlacement>("id", "key", "devices", "maxActive", "mode");
const analytics = shaped<PromoAnalytics>("totals", "byBanner", "byPlacement", "byCampaign", "daily");
const slot = shaped<PublicPromoSlot>("placement", "banners");
const bulkResult = shaped<BulkResult>("id", "ok");
const bannerPage: Validator<Page<PromoBanner>> = (value): value is Page<PromoBanner> => isRecord(value) && Array.isArray(value.items) && value.items.every((item) => banner(item)) && typeof value.total === "number";
const strings: Validator<string[]> = (value): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");

async function send<T>(method: "POST" | "PUT", path: string, validator: Validator<T>, ctx: MutationContext, body: Record<string, unknown> = {}): Promise<T> {
  return parse(validator, await apiRequest(path, { method, body: { ...body, reason: ctx.reason } }));
}

export const httpPromoService: PromoService = {
  banners: {
    list: async (query) => parse(bannerPage, await apiRequest(e.banners, { query: { ...query } })),
    get: async (id) => {
      try {
        return parse(banner, await apiRequest(e.banner(id)));
      } catch (error) {
        if (isApiError(error) && error.code === "not_found") return null;
        throw error;
      }
    },
    create: (input, ctx) => send("POST", e.banners, banner, ctx, { ...input }),
    update: (id, input, baseVersion, ctx) => send("PUT", e.banner(id), banner, ctx, { ...input, baseVersion }),
    duplicate: (id, ctx) => send("POST", e.bannerAction(id, "duplicate"), banner, ctx),
    setState: (id, state, ctx) => send("POST", e.bannerAction(id, state === "published" ? "publish" : state === "archived" ? "archive" : "unpublish"), banner, ctx),
    bulk: (ids, action, ctx) => send("POST", e.bulk, arrayOf(bulkResult), ctx, { ids, action }),
    campaigns: async () => parse(strings, await apiRequest(e.campaigns)),
  },
  placements: {
    list: async () => parse(arrayOf(placement), await apiRequest(e.placements)),
    save: (id, input, ctx) => (id === "new" ? send("POST", e.placements, placement, ctx, { ...input }) : send("PUT", e.placement(id), placement, ctx, { ...input })),
  },
  analytics: async (query) => parse(analytics, await apiRequest(e.analytics, { query: { ...query } })),
};

export const httpPublicPromoService: PublicPromoService = {
  slot: async (key, locale, context) => {
    try {
      return parse(slot, await apiRequest(e.publicSlot(key), { authenticated: false, locale, query: { location: context.location, audience: context.audience ?? "signed_out" } }));
    } catch (error) {
      if (isApiError(error) && error.code === "not_found") return null;
      throw error;
    }
  },
  track: async (events) => parse(shaped<{ accepted: number }>("accepted"), await apiRequest(e.publicEvents, { method: "POST", authenticated: false, body: { events } })),
};
