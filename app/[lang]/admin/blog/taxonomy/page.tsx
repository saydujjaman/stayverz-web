import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { TaxonomyManager } from "@/features/admin/components/taxonomy-manager";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.blog.taxonomy") };
}

async function TaxonomyPage() {
  const { allowed } = await staffWith("blog.manage");
  if (!allowed) return <NoAccess />;
  const [{ t }, taxonomy] = await Promise.all([getI18n(), adminApi().blog.taxonomy()]);
  return (
    <>
      <PageHeader back={{ href: "/admin/blog", label: t("admin.nav.blog") }} title={t("admin.blog.taxonomy")} description={t("admin.blog.taxonomyHelp")} />
      <TaxonomyManager categories={taxonomy.categories} authors={taxonomy.authors} />
    </>
  );
}

export default adminPage(TaxonomyPage);
