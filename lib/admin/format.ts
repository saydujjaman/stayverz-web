import { isIsoDate, toIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import type { Coupon, CouponState, ListQuery } from "@/types/admin";

/** Coupon lifecycle state on a given day. */
export function couponState(coupon: Pick<Coupon, "active" | "startsAt" | "expiresAt" | "usageLimit" | "usedCount">, today: IsoDate): CouponState {
  if (!coupon.active) return "inactive";
  if (coupon.expiresAt < today) return "expired";
  if (coupon.startsAt > today) return "scheduled";
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return "exhausted";
  return "active";
}

/** RFC 4180 CSV. Cells starting with = + - @ are prefixed so spreadsheets do not run them as formulas. */
export function toCsv(header: string[], rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    let text = String(value);
    if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

export const PAGE_SIZES = [10, 20, 50] as const;

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const text = Array.isArray(value) ? value[0] : value;
  return text && text.length <= 120 ? text : undefined;
}

/** Reads list filters from the URL. Unknown or malformed values are dropped. */
export function readListQuery(params: Params, defaults: Partial<ListQuery> = {}): ListQuery {
  const page = Number(first(params.page));
  const size = Number(first(params.size));
  const date = (value: string | undefined) => (value && isIsoDate(value) ? toIsoDate(value) : undefined);
  const dir = first(params.dir);
  return {
    ...defaults,
    q: first(params.q)?.trim() || defaults.q,
    status: first(params.status) ?? defaults.status,
    role: first(params.role) ?? defaults.role,
    type: first(params.type) ?? defaults.type,
    hostId: first(params.host) ?? defaults.hostId,
    guestId: first(params.guest) ?? defaults.guestId,
    listingId: first(params.listing) ?? defaults.listingId,
    from: date(first(params.from)) ?? defaults.from,
    to: date(first(params.to)) ?? defaults.to,
    sort: first(params.sort) ?? defaults.sort,
    dir: dir === "asc" || dir === "desc" ? dir : defaults.dir,
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZES.some((option) => option === size) ? size : (defaults.pageSize ?? 20),
  };
}

/** Builds a URL query for a list, keeping current filters and applying changes. */
export function listHref(pathname: string, params: Params, changes: Record<string, string | number | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const text = first(value);
    if (text) search.set(key, text);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") search.delete(key);
    else search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** A copy of an object without the given keys. */
export function omit<T extends object, K extends keyof T>(value: T, keys: readonly K[]): Omit<T, K> {
  const copy: Partial<T> = { ...value };
  for (const key of keys) delete copy[key];
  return copy as Omit<T, K>;
}

/** "2026-12-18T10:20:00+06:00" → "2026-12-18" */
export function dayOf(timestamp: string): IsoDate {
  return toIsoDate(timestamp.slice(0, 10));
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Date and time in Bangladesh time, in the given Intl locale. */
export function formatDateTime(timestamp: string, locale: string, style: "medium" | "full" = "medium"): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: style, timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(timestamp));
}

/** Today's date in Bangladesh. */
export function todayInDhaka(): IsoDate {
  return toIsoDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date()));
}

/** "Area, City" from the parts that exist ("" when neither is set, e.g. migrated listings without an address). */
export function placeOf(item: { area?: string | null; city?: string | null }): string {
  return [item.area, item.city].map((part) => (part ?? "").trim()).filter(Boolean).join(", ");
}
