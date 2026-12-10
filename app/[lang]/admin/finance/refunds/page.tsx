/*
 * File: app/[lang]/admin/finance/refunds/page.tsx — refunds (/admin/finance/refunds).
 *
 * Data: with Finance live (web Sprint 6) GET /v1/admin/finance/refunds; staff with finance.manage try a failed
 * refund again or close one sent by hand with its bank / bKash reference (LiveRefunds). With sample data the
 * original approve / reject list. Needs finance.view.
 */
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { decideRefundAction } from "@/features/admin/actions";
import { ExportButton } from "@/features/admin/components/export-button";
import { adminApi, liveMoney } from "@/lib/api/admin";
import { LiveRefunds } from "@/features/admin/components/live-money";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Refund } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.refunds") };
}

async function RefundsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const canManage = hasPermission(staff.permissions, "finance.manage");
  // web Sprint 6: refunds from the Stayverz API; the open ones first
  const liveQuery = readListQuery(params, { status: "open" });
  const livePage = await liveMoney.refunds({ ...liveQuery, status: liveQuery.status === "all" ? undefined : liveQuery.status });
  if (livePage) return <LiveRefunds page={livePage} i18n={await getI18n()} params={{ status: "open", ...params }} canManage={canManage} />;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().finance.refunds(readListQuery(params))]);
  const columns: Column<Refund>[] = [
    { key: "code", header: t("admin.common.reservation"), cell: (row) => <TextLink href={`/admin/reservations/${row.reservationId}`}>{row.reservationCode}</TextLink> },
    { key: "requested", header: t("admin.finance.requested"), cell: (row) => format.date(dayOf(row.requestedAt), "dayMonth"), sort: "requestedAt" },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guestName, desktopOnly: true },
    { key: "reason", header: t("admin.audit.reason"), cell: (row) => <span className="line-clamp-2">{row.reason}</span>, desktopOnly: true },
    { key: "charge", header: t("admin.finance.cancellationChargeShort"), cell: (row) => format.money(row.cancellationCharge), align: "right", desktopOnly: true },
    { key: "amount", header: t("admin.finance.refundAmount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      desktopOnly: !canManage,
      cell: (row) =>
        canManage && row.status === "requested" ? (
          <div className="flex justify-end gap-1.5">
            <ActionButton action={decideRefundAction.bind(null, row.id, "approved")} label={t("admin.finance.approveRefund")} confirmTitle={t("admin.finance.approveRefundTitle", { amount: format.money(row.amount), guest: row.guestName })} reason="required" variant="primary" successMessage={t("admin.finance.refundDecided")} />
            <ActionButton action={decideRefundAction.bind(null, row.id, "rejected")} label={t("admin.finance.rejectRefund")} confirmTitle={t("admin.finance.rejectRefundTitle")} reason="required" variant="danger" successMessage={t("admin.finance.refundDecided")} />
          </div>
        ) : null,
    },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.refunds")} description={t("admin.finance.refundsHelp")} />
      <FilterTabs pathname="/admin/finance/refunds" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["requested", "processed", "rejected"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.finance.searchRefunds")} dateRange actions={hasPermission(staff.permissions, "finance.export") ? <ExportButton report="refunds" /> : null} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/finance/refunds" params={params} />
    </>
  );
}

export default adminPage(RefundsPage);
