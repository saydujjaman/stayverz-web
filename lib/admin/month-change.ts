import { addMonths, type IsoMonth } from "@/lib/dates/iso-date";
import type { MonthlyRevenue } from "@/types/admin";

/**
 * Percent change of one calendar month against the month before it. Rows are looked up by month
 * rather than by position, so the running (partial) month is never compared with a full one and a
 * month with no takings counts as zero instead of shifting the comparison. Null when the earlier
 * month has nothing to compare against.
 */
export function monthChange(monthly: MonthlyRevenue[], month: IsoMonth, pick: (row: MonthlyRevenue) => number): number | null {
  const valueOf = (key: IsoMonth) => {
    const row = monthly.find((item) => item.month === key);
    return row ? pick(row) : 0;
  };
  const previous = valueOf(addMonths(month, -1));
  if (previous === 0) return null;
  return ((valueOf(month) - previous) / previous) * 100;
}
