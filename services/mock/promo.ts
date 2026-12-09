import "server-only";

import { ApiError } from "@/lib/api/errors";
import { promoStatus, publishProblems } from "@/lib/promo/validate";
import { persistPromo, promo, promoId, syncPromo, type DailyCounter } from "@/mocks/promo/store";
import type { BulkResult, MutationContext } from "@/types/admin";
import type { PromoAnalytics, PromoBanner, PromoBannerInput, PromoPlacement, PromoStatsRow, PublicPromoBanner } from "@/types/promo";
import type { PromoService, PublicPromoService } from "../promo-contract";
import { matchesText, oneIn, paginate, record } from "./admin";

/*
 * Development implementation of the promo contract. Applies the same rules
 * as the API (versions, publish requirements, placement limits, analytics
 * de-duplication) so the console behaves as it will against the backend.
 */

const now = () => new Date().toISOString();
const DEDUPE_MS = 30 * 60_000;

function find(id: string): PromoBanner {
  const banner = promo.banners.find((item) => item.id === id);
  if (!banner) throw new ApiError("not_found", "", 404);
  return banner;
}

function refresh(banner: PromoBanner): PromoBanner {
  banner.status = promoStatus(banner.state, banner.startsAt, banner.endsAt);
  return banner;
}

function inputOf(banner: PromoBanner): PromoBannerInput {
  const { internalName, title, subtitle, desktopImage, mobileImage, alt, ctaLabel, ctaUrl, locale, startsAt, endsAt, priority, displayOrder, placements, audience, location, campaign } = banner;
  return { internalName, title, subtitle, desktopImage, mobileImage, alt, ctaLabel, ctaUrl, locale, startsAt, endsAt, priority, displayOrder, placements, audience, location, campaign };
}

function changes(before: PromoBannerInput, after: PromoBannerInput) {
  return (Object.keys(after) as (keyof PromoBannerInput)[])
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((field) => ({ field, from: String(JSON.stringify(before[field]) ?? "").slice(0, 120), to: String(JSON.stringify(after[field]) ?? "").slice(0, 120) }));
}

function setState(banner: PromoBanner, state: PromoBanner["state"], ctx: MutationContext): PromoBanner {
  if (state === "published") {
    if (banner.state === "archived") throw new ApiError("conflict", "", 409, { state: "archived" });
    const problem = publishProblems(banner);
    if (problem === "image") throw new ApiError("validation", "", 422, { desktopImage: "image_required" });
    if (problem) throw new ApiError("validation", "", 422, { placements: "placement_required" });
    banner.publishedAt = now();
    banner.publishedBy = ctx.actor;
  }
  banner.state = state;
  banner.updatedAt = now();
  banner.updatedBy = ctx.actor;
  banner.version += 1;
  refresh(banner);
  const action = state === "published" ? "promo.published" : state === "archived" ? "promo.archived" : "promo.unpublished";
  record(ctx, action, { type: "promo", id: banner.id, label: banner.internalName }, { changes: [{ field: "state", from: "", to: state }] });
  return banner;
}

function live(banner: PromoBanner, at = Date.now()): boolean {
  return promoStatus(banner.state, banner.startsAt, banner.endsAt, at) === "published";
}

function liveCount(key: string): number {
  return promo.banners.filter((banner) => live(banner) && banner.placements.includes(key)).length;
}

function placementOut(placement: PromoPlacement): PromoPlacement {
  return { ...structuredClone(placement), liveCount: liveCount(placement.key) };
}

function rows(counters: DailyCounter[], keyOf: (counter: DailyCounter) => string, labelOf: (key: string) => string): PromoStatsRow[] {
  const sums = new Map<string, { impressions: number; clicks: number }>();
  for (const counter of counters) {
    const key = keyOf(counter);
    const sum = sums.get(key) ?? { impressions: 0, clicks: 0 };
    sum.impressions += counter.impressions;
    sum.clicks += counter.clicks;
    sums.set(key, sum);
  }
  return [...sums.entries()]
    .map(([key, sum]) => ({ key, label: labelOf(key), ...sum, ctr: sum.impressions ? sum.clicks / sum.impressions : 0 }))
    .sort((a, b) => b.impressions - a.impressions);
}

export const mockPromoService: PromoService = {
  banners: {
    async list(query) {
      syncPromo();
      const items = promo.banners
        .map(refresh)
        .filter((banner) => (query.status ? oneIn(query.status, banner.status) : banner.status !== "archived"))
        .filter((banner) => !query.type || oneIn(query.type, banner.locale))
        .filter((banner) => !query.role || banner.placements.some((key) => oneIn(query.role, key)))
        .filter((banner) => !query.campaign || banner.campaign === query.campaign)
        .filter((banner) => matchesText(query, banner.internalName, banner.title, banner.campaign));
      return structuredClone(paginate(items, query, "updatedAt"));
    },
    async get(id) {
      syncPromo();
      const banner = promo.banners.find((item) => item.id === id);
      return banner ? structuredClone(refresh(banner)) : null;
    },
    async create(input, ctx) {
      syncPromo();
      const banner: PromoBanner = { ...structuredClone(input), id: promoId("pb"), state: "draft", status: "draft", version: 1, createdAt: now(), updatedAt: now(), updatedBy: ctx.actor, publishedAt: null, publishedBy: null };
      promo.banners.unshift(banner);
      record(ctx, "promo.created", { type: "promo", id: banner.id, label: banner.internalName });
      persistPromo();
      return structuredClone(banner);
    },
    async update(id, input, baseVersion, ctx) {
      syncPromo();
      const banner = find(id);
      if (banner.version !== baseVersion) throw new ApiError("conflict", "", 409, { version: String(banner.version) });
      if (banner.state === "archived") throw new ApiError("conflict", "", 409, { state: "archived" });
      if (banner.state === "published" && publishProblems(input)) throw new ApiError("validation", "", 422, { desktopImage: "image_required" });
      const diff = changes(inputOf(banner), input);
      Object.assign(banner, structuredClone(input), { updatedAt: now(), updatedBy: ctx.actor, version: banner.version + 1 });
      refresh(banner);
      record(ctx, "promo.updated", { type: "promo", id, label: banner.internalName }, { changes: diff });
      persistPromo();
      return structuredClone(banner);
    },
    async duplicate(id, ctx) {
      syncPromo();
      const source = find(id);
      const copy: PromoBanner = { ...structuredClone(inputOf(source)), internalName: `${source.internalName} (copy)`.slice(0, 120), startsAt: null, endsAt: null, id: promoId("pb"), state: "draft", status: "draft", version: 1, createdAt: now(), updatedAt: now(), updatedBy: ctx.actor, publishedAt: null, publishedBy: null };
      promo.banners.unshift(copy);
      record(ctx, "promo.duplicated", { type: "promo", id: copy.id, label: copy.internalName }, { changes: [{ field: "source", from: "", to: id }] });
      persistPromo();
      return structuredClone(copy);
    },
    async setState(id, state, ctx) {
      syncPromo();
      const banner = setState(find(id), state, ctx);
      persistPromo();
      return structuredClone(banner);
    },
    async bulk(ids, action, ctx) {
      syncPromo();
      const target = action === "publish" ? "published" : action === "archive" ? "archived" : "draft";
      const results: BulkResult[] = ids.map((id) => {
        const banner = promo.banners.find((item) => item.id === id);
        if (!banner) return { id, label: id, ok: false, error: "not_found" };
        if (banner.state === target) return { id, label: banner.internalName, ok: false, error: "already" };
        if (target === "published" && banner.state === "archived") return { id, label: banner.internalName, ok: false, error: "wrong_status" };
        if (target === "published" && !banner.desktopImage) return { id, label: banner.internalName, ok: false, error: "no_image" };
        if (target === "published" && !banner.placements.length) return { id, label: banner.internalName, ok: false, error: "no_placement" };
        setState(banner, target, ctx);
        return { id, label: banner.internalName, ok: true, error: null };
      });
      persistPromo();
      return results;
    },
    async campaigns() {
      syncPromo();
      return [...new Set(promo.banners.map((banner) => banner.campaign).filter(Boolean))].sort();
    },
  },
  placements: {
    async list() {
      syncPromo();
      return promo.placements.map(placementOut);
    },
    async save(id, input, ctx) {
      syncPromo();
      if (promo.placements.some((item) => item.key === input.key && item.id !== id)) throw new ApiError("conflict", "", 409, { key: "key_taken" });
      const existing = promo.placements.find((item) => item.id === id);
      if (id !== "new" && !existing) throw new ApiError("not_found", "", 404);
      if (existing && existing.key !== input.key && liveCount(existing.key) > 0) throw new ApiError("validation", "", 422, { key: "key_in_use" });
      const placement: PromoPlacement = existing ?? { ...input, id: promoId("plc"), liveCount: 0, updatedAt: now(), updatedBy: ctx.actor };
      Object.assign(placement, input, { updatedAt: now(), updatedBy: ctx.actor });
      if (!existing) promo.placements.push(placement);
      record(ctx, existing ? "placement.updated" : "placement.created", { type: "placement", id: placement.id, label: placement.name }, { sensitive: true });
      persistPromo();
      return placementOut(placement);
    },
  },
  async analytics(query) {
    syncPromo();
    const counters = [...promo.daily.values()].filter(
      (counter) =>
        counter.date >= query.from.slice(0, 10) &&
        counter.date <= query.to.slice(0, 10) &&
        (!query.placement || counter.placement === query.placement) &&
        (!query.bannerId || counter.bannerId === query.bannerId) &&
        (!query.campaign || promo.banners.find((banner) => banner.id === counter.bannerId)?.campaign === query.campaign),
    );
    const impressions = counters.reduce((sum, counter) => sum + counter.impressions, 0);
    const clicks = counters.reduce((sum, counter) => sum + counter.clicks, 0);
    const bannerName = (id: string) => promo.banners.find((banner) => banner.id === id)?.internalName ?? id;
    const placementName = (key: string) => promo.placements.find((placement) => placement.key === key)?.name ?? key;
    const campaignOf = (counter: DailyCounter) => promo.banners.find((banner) => banner.id === counter.bannerId)?.campaign || "—";
    const byDate = new Map<string, { impressions: number; clicks: number }>();
    for (const counter of counters) {
      const day = byDate.get(counter.date) ?? { impressions: 0, clicks: 0 };
      day.impressions += counter.impressions;
      day.clicks += counter.clicks;
      byDate.set(counter.date, day);
    }
    const result: PromoAnalytics = {
      from: query.from,
      to: query.to,
      totals: { impressions, clicks, ctr: impressions ? clicks / impressions : 0 },
      byBanner: rows(counters, (counter) => counter.bannerId, bannerName),
      byPlacement: rows(counters, (counter) => counter.placement, placementName),
      byCampaign: rows(counters, campaignOf, (key) => key),
      daily: everyDay(query.from, query.to).map((date) => ({ date, ...(byDate.get(date) ?? { impressions: 0, clicks: 0 }) })),
    };
    return result;
  },
};

/** Every date in the range (at most a year), so charts show days without traffic. */
function everyDay(from: string, to: string): string[] {
  const days: string[] = [];
  const end = Date.parse(`${to.slice(0, 10)}T00:00:00Z`);
  for (let at = Date.parse(`${from.slice(0, 10)}T00:00:00Z`); at <= end && days.length < 366; at += 86_400_000) days.push(new Date(at).toISOString().slice(0, 10));
  return days;
}

export const mockPublicPromoService: PublicPromoService = {
  async slot(key, locale, context) {
    syncPromo();
    const placement = promo.placements.find((item) => item.key === key);
    if (!placement || !placement.active) return null;
    const audience = context.audience ?? "signed_out";
    const banners: PublicPromoBanner[] = promo.banners
      .filter((banner) => live(banner) && banner.placements.includes(key) && banner.locale === locale && banner.desktopImage)
      .filter((banner) => banner.audience === "everyone" || banner.audience === audience)
      .filter((banner) => !banner.location || banner.location === context.location)
      .sort((a, b) => b.priority - a.priority || a.displayOrder - b.displayOrder || a.id.localeCompare(b.id))
      .slice(0, placement.maxActive)
      .flatMap((banner) => (banner.desktopImage ? [{ id: banner.id, title: banner.title, subtitle: banner.subtitle, desktopImage: banner.desktopImage, mobileImage: banner.mobileImage, alt: banner.alt, ctaLabel: banner.ctaLabel, ctaUrl: banner.ctaUrl, campaign: banner.campaign }] : []));
    const { devices, desktopWidth, desktopHeight, mobileWidth, mobileHeight, mode, rotationSeconds } = placement;
    return { placement: { key, devices, desktopWidth, desktopHeight, mobileWidth, mobileHeight, mode, rotationSeconds }, banners: structuredClone(banners) };
  },
  async track(events) {
    syncPromo();
    let accepted = 0;
    const at = Date.now();
    for (const [key, time] of promo.seen) if (at - time > DEDUPE_MS) promo.seen.delete(key);
    for (const event of events) {
      if (!promo.banners.some((banner) => banner.id === event.bannerId)) continue;
      const bucket = Math.floor(Date.parse(event.at) / DEDUPE_MS);
      const dedupe = `${event.type}|${event.sessionId}|${event.bannerId}|${event.placement}|${bucket}`;
      if (promo.seen.has(dedupe)) continue;
      promo.seen.set(dedupe, at);
      const date = new Date(event.at).toISOString().slice(0, 10);
      const key = `${date}|${event.bannerId}|${event.placement}`;
      const counter = promo.daily.get(key) ?? { date, bannerId: event.bannerId, placement: event.placement, impressions: 0, clicks: 0 };
      if (event.type === "impression") counter.impressions += 1;
      else counter.clicks += 1;
      promo.daily.set(key, counter);
      accepted += 1;
    }
    if (accepted) persistPromo();
    return { accepted };
  },
};
