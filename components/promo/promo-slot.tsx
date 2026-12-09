import { getPromoSlot } from "@/lib/api/promo";
import type { ContentLocale } from "@/types/cms";
import { PromoCarousel } from "./promo-carousel";

/**
 * A promo placement on the public site. Renders nothing when the placement is
 * unknown, inactive, empty or the banner service fails, so the page around it
 * never breaks. The box reserves the placement's aspect ratio before the image
 * loads (no layout shift) and images load lazily unless `priority` is set.
 */
export async function PromoSlot({ placement, locale, location, priority = false, className }: { placement: string; locale: ContentLocale; location?: string; priority?: boolean; className?: string }) {
  const slot = await getPromoSlot(placement, locale, location ?? "");
  if (!slot || !slot.banners.length) return null;
  return <PromoCarousel slot={slot} locale={locale} priority={priority} className={className} />;
}
