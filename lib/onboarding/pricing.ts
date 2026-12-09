import type { Discount, ListingDraft, DraftValues } from "@/types/onboarding";

/** Price maths for step 4. Fee rates, categories and discount rules come from the backend. */

export function priceOf(values: DraftValues, categoryId: string): number {
  return values.prices.find((item) => item.id === categoryId)?.price ?? 0;
}

export function nightlyQuote(price: number, hostFeeRate: number, guestFeeRate: number) {
  const fee = Math.round(price * hostFeeRate);
  return { fee, youGet: price - fee, guestPays: Math.round(price * (1 + guestFeeRate)) };
}

/** The biggest enabled length-of-stay discount for a stay; discounts never add up. */
export function bestDiscount(discounts: Discount[], enabled: (id: string) => boolean, nights: number): Discount | null {
  return discounts
    .filter((item) => item.minNights !== null && nights >= item.minNights && enabled(item.id))
    .reduce<Discount | null>((best, item) => (best === null || item.percent > best.percent ? item : best), null);
}

export function exampleQuote(draft: ListingDraft, values: DraftValues) {
  const { example, discounts } = draft.pricing;
  const nights = example.nights.reduce((total, item) => total + item.count, 0);
  const gross = example.nights.reduce((total, item) => total + item.count * priceOf(values, item.categoryId), 0);
  const discount = bestDiscount(discounts, (id) => values.discounts.some((item) => item.id === id && item.enabled), nights);
  const off = discount ? Math.round((gross * discount.percent) / 100) : 0;
  return { nights, gross, discount, off, net: gross - off };
}
