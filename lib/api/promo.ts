import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { promoService, publicPromoService } from "@/services";
import type { PromoService } from "@/services/promo-contract";
import type { ContentLocale } from "@/types/cms";
import type { PublicPromoSlot } from "@/types/promo";

/** Promo banners (Package 3). Admin reads are per request; public slots are cached. */
export function promoApi(): PromoService {
  return promoService();
}

export const PROMOS_TAG = "public-promos";

/**
 * Live banners for one placement. Cached for minutes (start and end times
 * take effect within that window) and revalidated on publish. Never throws:
 * a failing banner service must not break the page around it.
 */
export async function getPromoSlot(placement: string, locale: ContentLocale, location = ""): Promise<PublicPromoSlot | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PROMOS_TAG, `${PROMOS_TAG}-${placement}`);
  try {
    return await publicPromoService().slot(placement, locale, { location: location || undefined, audience: "signed_out" });
  } catch {
    return null;
  }
}
