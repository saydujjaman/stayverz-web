import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { AdminReservation } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.reservations") };
}

async function ReservationsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("reservations.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().reservations.list(readListQuery(params))]);
  const columns: Column<AdminReservation>[] = [
    { key: "code", header: t("admin.reservations.code"), cell: (row) => row.code, sort: "code", className: "whitespace-nowrap" },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guestName, sort: "guestName" },
    { key: "listing", header: t("admin.reservations.listing"), cell: (row) => row.listingTitle, desktopOnly: true },
    { key: "host", header: t("admin.common.host"), cell: (row) => row.hostName, desktopOnly: true },
    { key: "dates", header: t("admin.reservations.dates"), cell: (row) => `${format.date(row.checkIn, "dayMonth")} – ${format.date(row.checkOut, "dayMonthYear")}`, sort: "checkIn", className: "whitespace-nowrap" },
    { key: "total", header: t("admin.reservations.total"), cell: (row) => format.money(row.total), sort: "total", align: "right", className: "whitespace-nowrap" },
    { key: "payment", header: t("admin.reservations.payment"), cell: (row) => <StatusBadge status={row.paymentStatus} />, desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.reservations.title")} description={t("admin.reservations.subtitle")} actions={hasPermission(staff.permissions, "reservations.create") ? <ButtonLink href="/admin/reservations/new">{t("admin.booking.bookForGuest")}</ButtonLink> : null} />
      <FilterTabs
        pathname="/admin/reservations"
        params={params}
        name="status"
        options={[
          { value: "", label: t("admin.common.all") },
          { value: "upcoming", label: t("admin.reservations.upcoming") },
          { value: "pending", label: t("admin.status.pending") },
          { value: "completed", label: t("admin.status.completed") },
          { value: "cancelled", label: t("admin.status.cancelled") },
        ]}
      />
      <ListToolbar placeholder={t("admin.reservations.search")} dateRange />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/reservations/${row.id}`} pathname="/admin/reservations" params={params} />
    </>
  );
}

export default adminPage(ReservationsPage);
