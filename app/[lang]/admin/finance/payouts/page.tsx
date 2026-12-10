/*
 * File: app/[lang]/admin/finance/payouts/page.tsx — host payouts (/admin/finance/payouts).
 *
 * Data: with Finance live (web Sprint 6) GET /v1/admin/finance/payouts by step (initiated → recommended → approved
 * → paid; sent back; cancelled), with "Run payouts now" (POST /v1/admin/payouts/run); a row opens the payout
 * (/admin/finance/payouts/:id). With sample data the original list. Needs finance.view.
 */
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { setPayoutStatusAction } from "@/features/admin/actions";
import { sendPayoutForApprovalAction } from "@/features/admin/ops-actions";
import { ExportButton } from "@/features/admin/components/export-button";
import { adminApi, liveMoney } from "@/lib/api/admin";
import { LivePayouts } from "@/features/admin/components/live-money";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Payout } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.payouts") };
}

async function PayoutsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const canManage = hasPermission(staff.permissions, "finance.manage");
  // web Sprint 6: payouts from the Stayverz API; the ones in the approval steps first
  const liveQuery = readListQuery(params, { status: "open" });
  const livePage = await liveMoney.payouts({ ...liveQuery, status: liveQuery.status === "all" ? undefined : liveQuery.status });
  if (livePage) return <LivePayouts page={livePage} i18n={await getI18n()} params={{ status: "open", ...params }} canManage={canManage} />;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().finance.payouts(readListQuery(params))]);
  const canApprove = hasPermission(staff.permissions, "approvals.act");
  // APR-03: a payout is paid only through the approval workflow; the accountant records the reference there.
  const actions = (row: Payout) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      {canApprove && (row.status === "pending" || row.status === "failed") ? (
        <ActionButton
          action={sendPayoutForApprovalAction.bind(null, row.id, row.hostId, row.hostName, row.amount)}
          label={t("admin.ops.sendForApproval")}
          confirmTitle={t("admin.ops.sendForApprovalTitle", { host: row.hostName, amount: format.money(row.amount) })}
          confirmBody={t("admin.ops.sendForApprovalBody")}
          reason="optional"
          variant="primary"
          successMessage={t("admin.ops.requestCreated")}
        />
      ) : null}
      {row.status === "processing" ? <TextLink href="/admin/approvals?type=host_payout&status=pending">{t("admin.ops.inApproval")}</TextLink> : null}
      {canManage && row.status === "processing" ? (
        <ActionButton action={setPayoutStatusAction.bind(null, row.id, "failed")} label={t("admin.finance.markFailed")} confirmTitle={t("admin.finance.markFailedTitle")} reason="required" variant="danger" successMessage={t("admin.finance.payoutUpdated")} />
      ) : null}
    </div>
  );
  const columns: Column<Payout>[] = [
    { key: "host", header: t("admin.common.host"), cell: (row) => <TextLink href={`/admin/users/${row.hostId}`}>{row.hostName}</TextLink>, sort: "hostName" },
    { key: "scheduled", header: t("admin.finance.scheduled"), cell: (row) => format.date(row.scheduledFor, "dayMonth"), sort: "scheduledFor" },
    { key: "account", header: t("admin.finance.account"), cell: (row) => `${t(`admin.method.${row.method}`)} · ${row.account}`, desktopOnly: true },
    { key: "bookings", header: t("admin.nav.reservations"), cell: (row) => format.number(row.reservationCodes.length), desktopOnly: true },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <span className="flex flex-col gap-0.5"><StatusBadge status={row.status} />{row.failureReason ? <span className="text-caption text-danger">{row.failureReason}</span> : null}</span> },
    { key: "actions", header: "", cell: actions, align: "right", desktopOnly: !canManage && !canApprove },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.payouts")} description={t("admin.finance.payoutsHelp")} />
      <FilterTabs
        pathname="/admin/finance/payouts"
        params={params}
        name="status"
        options={[{ value: "", label: t("admin.common.all") }, ...(["pending", "processing", "completed", "failed"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]}
      />
      <ListToolbar placeholder={t("admin.finance.searchPayouts")} dateRange actions={hasPermission(staff.permissions, "finance.export") ? <ExportButton report="payouts" /> : null} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/finance/payouts" params={params} />
    </>
  );
}

export default adminPage(PayoutsPage);
