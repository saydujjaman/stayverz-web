import type { Metadata } from "next";
import { NoAccess, PageHeader, Panel } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { SubNav } from "@/components/admin/sub-nav";
import { approvalTabs } from "@/features/admin/ops-tabs";
import { WorkflowEditor } from "@/features/admin/components/workflow-editor";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.approvalWorkflows") };
}

async function WorkflowsPage() {
  const { staff, allowed } = await staffWith("approvals.view");
  if (!allowed) return <NoAccess />;
  const [{ t, language }, processes] = await Promise.all([getI18n(), adminOpsApi().approvals.processes()]);
  const editable = hasPermission(staff.permissions, "approvals.configure");
  return (
    <>
      <PageHeader back={{ href: "/admin/approvals", label: t("admin.nav.approvals") }} title={t("admin.nav.approvalWorkflows")} description={editable ? t("admin.ops.workflowsHelp") : t("admin.ops.workflowsReadOnly")} />
      <SubNav current="/admin/approvals/workflows" items={approvalTabs(t)} />
      <div className="flex flex-col gap-4">
        {processes.map((process) => (
          <Panel key={process.id} title={t(`admin.ops.process.${process.id}`)} description={process.updatedBy ? t("admin.ops.lastChanged", { name: process.updatedBy, at: formatDateTime(process.updatedAt, language.dateLocale) }) : undefined}>
            <WorkflowEditor process={process} editable={editable} />
          </Panel>
        ))}
      </div>
    </>
  );
}

export default adminPage(WorkflowsPage);
