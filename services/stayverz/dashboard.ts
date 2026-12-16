import "server-only";

/*
 * File: services/stayverz/dashboard.ts — the redesigned admin dashboard's data from the Stayverz API (web Sprint 15).
 *
 * Why: the new dashboard (Figma, Dec 2026) shows a period (last 7, 30 or 90 days or custom dates) compared with
 * the period before: six headline figures, gross booking value per month, what needs the staff member's attention
 * with a detail line, the newest bookings, bookings by type and who cancelled. One API call gives all of it; this
 * turns it into typed, taka-based objects for features/admin/components/live-dashboard.tsx. Every part the staff
 * member may not see comes back null and is hidden on the page.
 *
 * API call:
 *   GET /v1/admin/dashboard?period=7d|30d|90d|custom&from=YYYY-MM-DD&to=YYYY-MM-DD   [dashboard.view]
 */
import { apiRequest } from "@/lib/api/client";
import { list, num, obj, str, strOrNull, taka } from "./parse";

export const PERIODS = ["7d", "30d", "90d", "custom"] as const;
export type PeriodKey = (typeof PERIODS)[number];

/** A figure for this period and the one before. */
export interface Pair {
  value: number;
  previous: number;
}

export interface QueueRow {
  key: string;
  count: number;
  /** the console page where the work is done (from the API) */
  path: string;
  detail: { oldestAt: string | null; amount: number | null; large: number | null; kind: string | null } | null;
}

export interface DashboardBooking {
  id: string;
  code: string;
  guestName: string;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
  /** taka */
  total: number;
  /** the API's own status (confirmed, on_hold_verification, pending_payment, cancelled …) */
  status: string;
  /** guest, host, staff or system, when cancelled */
  cancelledByRole: string | null;
}

export interface DashboardData {
  generatedAt: string;
  today: string;
  period: { key: PeriodKey; from: string; to: string; days: number; previousFrom: string; previousTo: string };
  kpis: {
    /** taka */
    gbv: Pair | null;
    bookings: Pair | null;
    /** taka */
    commission: Pair | null;
    activeListings: Pair | null;
    newUsers: Pair | null;
    cancellations: { count: number; rate: number; previousRate: number } | null;
  };
  /** 12 months, this month last; taka */
  gbvMonthly: { month: string; gbv: number; bookings: number }[] | null;
  byType: { stays: number; services: number } | null;
  cancelledBy: { guest: number; host: number; stayverz: number } | null;
  queues: QueueRow[];
  /** null when the staff member may not see bookings */
  recent: DashboardBooking[] | null;
}

const pair = (v: unknown): Pair | null => (v ? { value: num(obj(v).value), previous: num(obj(v).previous) } : null);

/** The dashboard for a period (default the last 30 days). */
export async function dashboard(q: { period: PeriodKey; from?: string; to?: string }): Promise<DashboardData> {
  const params = new URLSearchParams({ period: q.period });
  if (q.period === "custom" && q.from && q.to) {
    params.set("from", q.from);
    params.set("to", q.to);
  }
  const d = obj(await apiRequest(`/v1/admin/dashboard?${params.toString()}`));
  const insights = obj(d.insights);
  const k = obj(insights.kpis);
  const p = obj(insights.period);
  const bookings = d.bookings ? obj(d.bookings) : null;
  const cancellations = k.cancellations ? obj(k.cancellations) : null;
  const period = str(p.key) as PeriodKey;
  return {
    generatedAt: str(d.generatedAt),
    today: str(d.today),
    period: { key: PERIODS.includes(period) ? period : "30d", from: str(p.from), to: str(p.to), days: num(p.days), previousFrom: str(p.previousFrom), previousTo: str(p.previousTo) },
    kpis: {
      // money pairs arrive in paisa
      gbv: k.gbvPaisa ? { value: taka(obj(k.gbvPaisa).value), previous: taka(obj(k.gbvPaisa).previous) } : null,
      bookings: pair(k.bookings),
      commission: k.commissionPaisa ? { value: taka(obj(k.commissionPaisa).value), previous: taka(obj(k.commissionPaisa).previous) } : null,
      activeListings: pair(k.activeListings),
      newUsers: pair(k.newUsers),
      cancellations: cancellations ? { count: num(cancellations.count), rate: num(cancellations.rate), previousRate: num(cancellations.previousRate) } : null,
    },
    gbvMonthly: insights.gbvMonthly ? list(insights.gbvMonthly).map((row) => ({ month: str(obj(row).month), gbv: taka(obj(row).gbvPaisa), bookings: num(obj(row).bookings) })) : null,
    byType: insights.byType ? { stays: num(obj(insights.byType).stays), services: num(obj(insights.byType).services) } : null,
    cancelledBy: insights.cancelledBy ? { guest: num(obj(insights.cancelledBy).guest), host: num(obj(insights.cancelledBy).host), stayverz: num(obj(insights.cancelledBy).stayverz) } : null,
    queues: list(d.queues).map((row) => {
      const r = obj(row);
      const detail = r.detail ? obj(r.detail) : null;
      return {
        key: str(r.key),
        count: num(r.count),
        path: str(r.path),
        detail: detail
          ? {
              oldestAt: strOrNull(detail.oldestAt),
              amount: detail.amountPaisa === undefined ? null : taka(detail.amountPaisa),
              large: detail.large === undefined ? null : num(detail.large),
              kind: strOrNull(detail.kind),
            }
          : null,
      };
    }),
    recent: bookings
      ? list(bookings.recent).map((row) => {
          const b = obj(row);
          return {
            id: str(b.id),
            code: str(b.code),
            guestName: str(obj(b.guest).name),
            listingTitle: str(obj(b.listing).title),
            checkIn: str(b.checkIn),
            checkOut: str(b.checkOut),
            total: taka(b.totalPaisa),
            status: str(b.status),
            cancelledByRole: strOrNull(b.cancelledByRole),
          };
        })
      : null,
  };
}
