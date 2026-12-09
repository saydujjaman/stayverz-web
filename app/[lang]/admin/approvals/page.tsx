import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubNav } from "@/components/admin/sub-nav";
import { approvalTabs } from "@/features/admin/ops-tabs";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { createApprovalAction } from "@/features/admin/ops-actions";
import { adminApi, adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { APPROVAL_PROCESSES, type ApprovalRequest } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.approvals") };
}

async function ApprovalsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("approvals.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page, people] = await Promise.all([
    getI18n(),
    adminOpsApi().approvals.list(readListQuery(params, { sort: "createdAt", dir: "desc" })),
    adminApi().users.list({ page: 1, pageSize: 200, role: "host,guest", sort: "name", dir: "asc" }),
  ]);
  const canAct = hasPermission(staff.permissions, "approvals.act");
  const columns: Column<ApprovalRequest>[] = [
    { key: "code", header: t("admin.ops.request"), cell: (row) => row.code, sort: "code" },
    { key: "process", header: t("admin.common.type"), cell: (row) => t(`admin.ops.process.${row.process}`) },
    { key: "payee", header: t("admin.ops.payee"), cell: (row) => row.payee.name },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right" },
    { key: "step", header: t("admin.ops.currentStep"), cell: (row) => (row.status === "pending" ? (row.steps[row.stepIndex]?.name ?? "—") : "—"), desktopOnly: true },
    { key: "initiator", header: t("admin.ops.initiator"), cell: (row) => row.initiator.name, desktopOnly: true },
    { key: "created", header: t("admin.common.date"), cell: (row) => format.date(dayOf(row.createdAt), "dayMonth"), sort: "createdAt", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  const processOptions = APPROVAL_PROCESSES.filter((id) => id === "adjustment" || id === "refund").map((value) => ({ value, label: t(`admin.ops.process.${value}`) }));
  return (
    <>
      <PageHeader
        title={t("admin.nav.approvals")}
        description={t("admin.ops.approvalsHelp")}
        actions={
          canAct ? (
            <FormDialog
              action={createApprovalAction}
              label={t("admin.ops.newRequest")}
              title={t("admin.ops.newRequest")}
              description={t("admin.ops.newRequestHelp")}
              variant="primary"
              fields={[
                { name: "process", label: t("admin.common.type"), type: "select", options: processOptions, required: true, initial: "adjustment" },
                { name: "payeeId", label: t("admin.ops.payee"), type: "select", options: people.items.map((user) => ({ value: user.id, label: `${user.name} · ${t(`admin.ops.role.${user.role}`)}` })), required: true },
                { name: "amount", label: t("admin.ops.amountBdt"), type: "number", required: true, min: 1 },
                { name: "title", label: t("admin.ops.requestTitle"), type: "text", required: true },
              ]}
              successMessage={t("admin.ops.requestCreated")}
            />
          ) : null
        }
      />
      <SubNav current="/admin/approvals" items={approvalTabs(t)} />
      <FilterTabs
        pathname="/admin/approvals"
        params={params}
        name="status"
        options={[{ value: "", label: t("admin.common.all") }, ...(["pending", "sent_back", "approved", "closed", "rejected"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]}
      />
      <ListToolbar placeholder={t("admin.ops.searchApprovals")} dateRange filters={[{ name: "type", label: t("admin.common.type"), multiple: true, options: APPROVAL_PROCESSES.map((value) => ({ value, label: t(`admin.ops.process.${value}`) })) }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/approvals/${row.id}`} pathname="/admin/approvals" params={params} />
    </>
  );
}

export default adminPage(ApprovalsPage);
