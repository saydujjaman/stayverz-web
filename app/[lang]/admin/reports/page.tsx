import { hasPermission } from "@/config/admin-permissions";
import type { Metadata } from "next";
import Link from "next/link";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { ReportsPanel } from "@/features/admin/components/reports-panel";
import { isMockData } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { ADMIN_REPORTS } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.reports") };
}

async function ReportsPage() {
  const { staff, allowed } = await staffWith("reports.view");
  if (!allowed) return <NoAccess />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader
        title={t("admin.nav.reports")}
        description={t("admin.ops.reportsHelp")}
        actions={
          <Link href="/admin/reports/statement" className="inline-flex h-9 items-center rounded-control border border-border-strong px-3 text-small font-semibold text-ink hover:bg-surface-subtle">
            {t("admin.ops.hostStatement")}
          </Link>
        }
      />
      <ReportsPanel backendExports={!isMockData()} canExport={hasPermission(staff.permissions, "reports.export")} reports={ADMIN_REPORTS.map((id) => ({ id, title: t(`admin.ops.report.${id}.title`), description: t(`admin.ops.report.${id}.body`) }))} />
    </>
  );
}

export default adminPage(ReportsPage);
