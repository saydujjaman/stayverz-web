/*
 * File: app/[lang]/admin/reservations/page.tsx — the bookings list (/admin/reservations).
 *
 * Why: staff find any booking by code, guest, host or listing, see where it stands and open it.
 *
 * Data: with Reservations live (config/live-areas.ts, web Sprint 5) the Stayverz API — GET /v1/admin/bookings with
 * search, status tabs (attention, upcoming, in progress, past, cancelled) that show how many bookings each has, stay
 * dates and sorting; the API's own status and payment words are shown. With sample data the original list.
 * Needs reservations.view (API: bookings.read). "Book for a guest" (reservations.create) books on the API too (web Sprint 12).
 */
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { adminApi, getLiveBookingsPage, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { AdminReservation } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.reservations") };
}

/** Live tabs: value sent as ?status= (a group or one API status) and the API statuses its count adds up. */
const LIVE_TABS: { value: string; label: MessageKey; statuses: string[] | null }[] = [
  { value: "", label: "admin.common.all", statuses: null },
  { value: "attention", label: "admin.bookings.tabAttention", statuses: ["requested", "pending_payment", "on_hold_verification"] },
  // upcoming also depends on today's date, so it has no count
  { value: "upcoming", label: "admin.reservations.upcoming", statuses: [] },
  { value: "in_progress", label: "admin.status.in_progress", statuses: ["in_progress"] },
  { value: "past", label: "admin.bookings.tabPast", statuses: ["completed", "review_closed"] },
  { value: "cancelled", label: "admin.status.cancelled", statuses: ["cancelled"] },
];

async function ReservationsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("reservations.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const live = isLiveArea("reservations");
  const query = readListQuery(params);
  const [{ t, format }, livePage] = await Promise.all([getI18n(), live ? getLiveBookingsPage(query) : null]);
  const page = livePage ?? (await adminApi().reservations.list(query));
  const columns: Column<AdminReservation>[] = [
    { key: "code", header: t("admin.reservations.code"), cell: (row) => row.code, sort: "code", className: "whitespace-nowrap" },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guestName, sort: "guestName" },
    { key: "listing", header: t("admin.reservations.listing"), cell: (row) => (row.listingCity ? `${row.listingTitle} · ${row.listingCity}` : row.listingTitle), desktopOnly: true },
    { key: "host", header: t("admin.common.host"), cell: (row) => row.hostName, desktopOnly: true },
    { key: "dates", header: t("admin.reservations.dates"), cell: (row) => `${format.date(row.checkIn, "dayMonth")} – ${format.date(row.checkOut, "dayMonthYear")}`, sort: "checkIn", className: "whitespace-nowrap" },
    { key: "total", header: t("admin.reservations.total"), cell: (row) => format.money(row.total), sort: "total", align: "right", className: "whitespace-nowrap" },
    { key: "payment", header: t("admin.reservations.payment"), cell: (row) => <StatusBadge status={row.livePayment ?? row.paymentStatus} />, desktopOnly: true },
    {
      key: "status",
      header: t("admin.common.status"),
      cell: (row) => (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.liveStatus ?? row.status} />
          {row.openChange ? <span className="text-caption text-warning">{t("admin.bookings.changeWaiting")}</span> : null}
        </span>
      ),
    },
  ];
  const counts = livePage?.counts;
  const countOf = (statuses: string[] | null) => (counts && statuses?.length !== 0 ? (statuses ?? Object.keys(counts)).reduce((sum, key) => sum + (counts[key] ?? 0), 0) : undefined);
  const tabs = live
    ? LIVE_TABS.map((tab) => ({ value: tab.value, label: t(tab.label), count: countOf(tab.statuses) }))
    : [
        { value: "", label: t("admin.common.all") },
        { value: "upcoming", label: t("admin.reservations.upcoming") },
        { value: "pending", label: t("admin.status.pending") },
        { value: "completed", label: t("admin.status.completed") },
        { value: "cancelled", label: t("admin.status.cancelled") },
      ];
  return (
    <>
      <PageHeader title={t("admin.reservations.title")} description={t("admin.reservations.subtitle")} actions={hasPermission(staff.permissions, "reservations.create") ? <ButtonLink href="/admin/reservations/new">{t("admin.booking.bookForGuest")}</ButtonLink> : null} />
      <FilterTabs pathname="/admin/reservations" params={params} name="status" options={tabs} />
      <ListToolbar placeholder={t(live ? "admin.bookings.search" : "admin.reservations.search")} dateRange />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/reservations/${row.id}`} pathname="/admin/reservations" params={params} />
    </>
  );
}

export default adminPage(ReservationsPage);
