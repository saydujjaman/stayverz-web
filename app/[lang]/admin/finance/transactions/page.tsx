/*
 * File: app/[lang]/admin/finance/transactions/page.tsx — every money movement (/admin/finance/transactions).
 *
 * Data: with Finance live (web Sprint 6) GET /v1/admin/finance/transactions — payments in, refunds and payouts out,
 * searchable by reference, booking code, host or guest, filtered by kind, status and dates (LiveTransactions).
 * With sample data the original list. Needs finance.view.
 */
import { hasPermission } from "@/config/admin-permissions";
import type { Metadata } from "next";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ExportButton } from "@/features/admin/components/export-button";
import { adminApi, liveMoney } from "@/lib/api/admin";
import { LiveTransactions } from "@/features/admin/components/live-money";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Transaction } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.transactions") };
}

const TYPES = ["booking_payment", "refund", "payout", "cancellation_charge"] as const;
const STATUSES = ["succeeded", "pending", "failed", "reversed"] as const;

async function TransactionsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // web Sprint 6: payments, refunds and payouts from the Stayverz API (?kind= is comma-separated, like ?status=)
  const kind = typeof params.kind === "string" ? params.kind : undefined;
  const livePage = await liveMoney.transactions({ ...readListQuery(params), kind });
  if (livePage) return <LiveTransactions page={livePage} i18n={await getI18n()} params={params} />;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().finance.transactions(readListQuery(params))]);
  const columns: Column<Transaction>[] = [
    { key: "ref", header: t("admin.finance.reference"), cell: (row) => row.reference, sort: "reference" },
    { key: "date", header: t("admin.common.date"), cell: (row) => format.date(dayOf(row.createdAt), "dayMonth"), sort: "createdAt" },
    { key: "type", header: t("admin.common.type"), cell: (row) => t(`admin.transactionType.${row.type}`) },
    { key: "host", header: t("admin.common.host"), cell: (row) => row.hostName, desktopOnly: true },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guestName ?? "—", desktopOnly: true },
    { key: "method", header: t("admin.finance.method"), cell: (row) => t(`admin.method.${row.method}`), desktopOnly: true },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.transactions")} description={t("admin.finance.transactionsHelp")} />
      <ListToolbar
        placeholder={t("admin.finance.searchTransactions")}
        dateRange
        filters={[
          { name: "type", multiple: true, label: t("admin.common.allTypes"), options: TYPES.map((value) => ({ value, label: t(`admin.transactionType.${value}`) })) },
          { name: "status", multiple: true, label: t("admin.common.allStatuses"), options: STATUSES.map((value) => ({ value, label: t(`admin.status.${value}`) })) },
        ]}
        actions={hasPermission(staff.permissions, "finance.export") ? <ExportButton report="transactions" /> : null}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/finance/transactions/${row.id}`} pathname="/admin/finance/transactions" params={params} />
    </>
  );
}

export default adminPage(TransactionsPage);
