/*
 * File: app/[lang]/admin/support/page.tsx — support cases (/admin/support).
 *
 * Data: with Support live (web Sprint 8) GET /v1/admin/support/desk — tabs Active / Mine / Unassigned / Overdue /
 * Resolved / Closed with counts, search, priority and category (LiveSupportDesk); with sample data the original
 * ticket list. Needs support.view.
 */
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { Badge } from "@/components/admin/badge";
import { ROLE_LABEL } from "@/config/roles";
import { adminApi, liveSupport } from "@/lib/api/admin";
import { deskFilters, LiveSupportDesk } from "@/features/admin/components/live-support";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { SupportTicket } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.tickets") };
}

const PRIORITY_TONE = { low: "neutral", normal: "neutral", high: "warning", urgent: "danger" } as const;

async function TicketsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // web Sprint 8: with Support live, the Stayverz API's case queue (?view= picks Active / Mine / Unassigned / …)
  const query = readListQuery(params);
  const livePage = await liveSupport.desk({
    ...query,
    status: undefined,
    ...deskFilters(typeof params.view === "string" ? params.view : ""),
    priority: typeof params.priority === "string" ? params.priority : undefined,
    category: query.type,
  });
  if (livePage) return <LiveSupportDesk page={livePage} i18n={await getI18n()} params={params} />;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().support.tickets(readListQuery(params))]);
  const columns: Column<SupportTicket>[] = [
    { key: "subject", header: t("admin.support.subject"), cell: (row) => row.subject },
    { key: "number", header: t("admin.support.ticket"), cell: (row) => row.number, desktopOnly: true },
    { key: "requester", header: t("admin.support.requester"), cell: (row) => `${row.requesterName} · ${t(ROLE_LABEL[row.requesterRole])}` },
    { key: "category", header: t("admin.common.type"), cell: (row) => t(`admin.support.category.${row.category}`), desktopOnly: true },
    { key: "priority", header: t("admin.support.priority"), cell: (row) => <Badge tone={PRIORITY_TONE[row.priority]}>{t(`admin.priority.${row.priority}`)}</Badge> },
    { key: "assignee", header: t("admin.support.assignee"), cell: (row) => row.assigneeName ?? t("admin.support.unassigned"), desktopOnly: true },
    { key: "updated", header: t("admin.common.updated"), cell: (row) => format.date(dayOf(row.updatedAt), "dayMonth"), sort: "updatedAt", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.support.title")} description={t("admin.support.subtitle")} />
      <FilterTabs pathname="/admin/support" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["open", "pending", "resolved", "closed"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar
        placeholder={t("admin.support.search")}
        filters={[
          { name: "type", multiple: true, label: t("admin.common.allTypes"), options: (["booking", "payment", "listing", "account", "other"] as const).map((value) => ({ value, label: t(`admin.support.category.${value}`) })) },
          { name: "role", label: t("admin.support.anyAssignee"), options: [{ value: "unassigned", label: t("admin.support.unassigned") }, { value: staff.id, label: t("admin.support.assignedToMe") }] },
        ]}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/support/${row.id}`} pathname="/admin/support" params={params} />
    </>
  );
}

export default adminPage(TicketsPage);
