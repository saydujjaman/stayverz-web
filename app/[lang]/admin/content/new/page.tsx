import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { NewPageForm } from "@/features/cms/components/new-page-form";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("cms.pages.new") };
}

async function NewContentPage() {
  const { allowed } = await staffWith("pages.create");
  if (!allowed) return <NoAccess />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader back={{ href: "/admin/content", label: t("admin.nav.websiteContent") }} title={t("cms.pages.new")} description={t("cms.pages.newHelp")} />
      <NewPageForm />
    </>
  );
}

export default adminPage(NewContentPage);
