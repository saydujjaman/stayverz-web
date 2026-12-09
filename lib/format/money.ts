/** English number locale: Indian digit grouping, as used in Bangladesh (1,26,545). */
export const DEFAULT_NUMBER_LOCALE = "en-IN";

export const CURRENCY_CODE = "BDT";

const numberFormatters = new Map<string, Intl.NumberFormat>();
const currencyFormatters = new Map<string, Intl.NumberFormat>();

function numberFormatter(locale: string): Intl.NumberFormat {
  let formatter = numberFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    numberFormatters.set(locale, formatter);
  }
  return formatter;
}

function currencyFormatter(locale: string): Intl.NumberFormat {
  let formatter = currencyFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: "currency", currency: CURRENCY_CODE, maximumFractionDigits: 0 });
    currencyFormatters.set(locale, formatter);
  }
  return formatter;
}

/**
 * Formats a BDT amount. English keeps the design's `BDT 1,26,545`; other
 * languages use their own Intl currency format (Bangla: ৳১,২৬,৫৪৫).
 */
export function formatBdt(amount: number, locale: string = DEFAULT_NUMBER_LOCALE): string {
  const rounded = Math.round(amount);
  if (locale !== DEFAULT_NUMBER_LOCALE) return currencyFormatter(locale).format(rounded);
  const sign = rounded < 0 ? "− " : "";
  return `${sign}${CURRENCY_CODE} ${numberFormatter(locale).format(Math.abs(rounded))}`;
}

export function formatAmount(amount: number, locale: string = DEFAULT_NUMBER_LOCALE): string {
  return numberFormatter(locale).format(Math.round(amount));
}

/** Short price for tight spaces such as mobile calendar cells, e.g. `6.5k`. */
export function formatCompactAmount(amount: number): string {
  if (amount >= 100_000) {
    return `${trimDecimal(amount / 100_000)}L`;
  }
  if (amount >= 1_000) {
    return `${trimDecimal(amount / 1_000)}k`;
  }
  return String(Math.round(amount));
}

function trimDecimal(value: number): string {
  return (Math.round(value * 10) / 10).toString();
}
