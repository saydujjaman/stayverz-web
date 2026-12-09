import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Pagination } from "@/components/admin/data-table";
import { NoAccess } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { PropertyCalendar } from "@/features/admin/components/property-calendar";
import { todayInDhaka } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { addDays, isIsoDate, isIsoMonth, monthOf, toIsoDate, toIsoMonth } from "@/lib/dates/iso-date";
import { getI18n } from "@/lib/i18n/server";
import type { CalendarFilter, CalendarView } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.calendar") };
}

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
const FILTERS: CalendarFilter[] = ["all", "booked", "pending", "blocked", "free"];
const VIEWS: CalendarView[] = ["month", "14", "7"];

async function Calendar({ searchParams, canManage }: ListPageProps & { canManage: boolean }) {
  await connection();
  const params = await searchParams;
  const today = todayInDhaka();
  const current = monthOf(today);
  const view = VIEWS.find((item) => item === one(params.view)) ?? "month";
  const rawStart = one(params.start);
  const start = rawStart && isIsoDate(rawStart) ? toIsoDate(rawStart) : today;
  const raw = one(params.month);
  const month = view !== "month" ? monthOf(start) : raw && isIsoMonth(raw) ? toIsoMonth(raw) : current;
  const range = view === "month" ? {} : { from: start, to: addDays(start, Number(view) - 1) };
  const filter = FILTERS.find((item) => item === one(params.filter)) ?? "all";
  const page = Math.max(1, Number(one(params.page)) || 1);
  const search = { q: one(params.q)?.slice(0, 80) ?? "", address: one(params.address)?.slice(0, 80) ?? "", phone: one(params.phone)?.slice(0, 20) ?? "", city: one(params.city) ?? "" };
  const query = { q: search.q || undefined, address: search.address || undefined, phone: search.phone || undefined, city: search.city || undefined, filter, page, pageSize: 50 };
  let grid = await adminApi().calendar.month({ month, ...range, ...query });
  // The calendar service owns "today" (the mock clock can differ from the wall clock): start a default window there.
  if (view !== "month" && !rawStart && grid.today !== start) grid = await adminApi().calendar.month({ month: monthOf(grid.today), from: grid.today, to: addDays(grid.today, Number(view) - 1), ...query });
  const kept: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) if (typeof value === "string" && value) kept[key] = value;
  return (
    <>
      <PropertyCalendar grid={grid} canManage={canManage} currentMonth={current} filter={filter} search={search} params={kept} view={view} jumpTo={one(params.at)} />
      {grid.total > grid.pageSize ? (
        <div className="mt-4 overflow-hidden rounded-card border border-border/80 bg-surface shadow-card">
          <Pagination page={{ items: grid.rows, total: grid.total, page: grid.page, pageSize: grid.pageSize }} pathname="/admin/calendar" params={params} />
        </div>
      ) : null}
    </>
  );
}

async function CalendarPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("listings.view");
  if (!allowed) return <NoAccess />;
  return (
    <Suspense fallback={null}>
      <Calendar searchParams={searchParams} canManage={hasPermission(staff.permissions, "listings.manage")} />
    </Suspense>
  );
}

export default adminPage(CalendarPage);
