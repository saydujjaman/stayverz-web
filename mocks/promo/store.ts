import "server-only";

import { loadSnapshot, restoreArray, restoreMap, saveSnapshot, snapshotTime } from "@/mocks/persist";
import type { PromoBanner, PromoPlacement } from "@/types/promo";
import { seedBanners, seedDaily, seedPlacements } from "./seed";

/*
 * Development-only promo data: placements, banners and aggregated analytics
 * (per day × banner × placement), persisted to .mock-data/promo.json.
 */

export interface DailyCounter {
  date: string;
  bannerId: string;
  placement: string;
  impressions: number;
  clicks: number;
}

export const promo = {
  placements: seedPlacements(),
  banners: seedBanners(),
  /** key: date|bannerId|placement */
  daily: new Map<string, DailyCounter>(seedDaily()),
  /** De-duplication keys already counted: type|sessionId|bannerId|placement|30-minute bucket. */
  seen: new Map<string, number>(),
  sequence: 3000,
};

let loadedAt = 0;

function load(): void {
  const saved = loadSnapshot("promo");
  loadedAt = snapshotTime("promo");
  if (!saved) return;
  if (typeof saved.sequence === "number") promo.sequence = saved.sequence;
  restoreArray<PromoPlacement>(promo.placements, saved.placements);
  restoreArray<PromoBanner>(promo.banners, saved.banners);
  restoreMap(promo.daily, saved.daily);
}
load();

/**
 * Route handlers (the tracking relay) and pages can run in separate module
 * instances in development, so each call re-reads the snapshot when another
 * instance wrote a newer one, and writes are immediate.
 */
export function syncPromo(): void {
  if (snapshotTime("promo") > loadedAt) load();
}

export function persistPromo(): void {
  saveSnapshot("promo", () => ({ placements: promo.placements, banners: promo.banners, daily: promo.daily, sequence: promo.sequence }), true);
  loadedAt = snapshotTime("promo");
}

export const promoId = (prefix: string) => `${prefix}_${(promo.sequence += 1).toString(36)}`;
