import type { Metadata } from "next";
import { Badge } from "@/components/admin/badge";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { BrandingEditor } from "@/features/branding/components/branding-editor";
import { brandingApi } from "@/lib/api/branding";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.branding") };
}

async function BrandingPage() {
  const { staff, allowed } = await staffWith("branding.view");
  if (!allowed) return <NoAccess />;
  const [{ t }, state, revisions] = await Promise.all([getI18n(), brandingApi().get(), brandingApi().revisions()]);
  const has = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const can = { edit: has("branding.edit"), upload: has("branding.upload") && has("branding.edit"), publish: has("branding.publish"), rollback: has("branding.rollback") };
  return (
    <>
      <PageHeader title={t("admin.nav.branding")} description={t("branding.subtitle")} actions={!can.edit ? <Badge tone="neutral">{t("admin.settings.readOnly")}</Badge> : null} />
      <BrandingEditor key={`${state.version}-${state.publishedRevision}`} state={state} revisions={revisions} can={can} />
    </>
  );
}

export default adminPage(BrandingPage);
