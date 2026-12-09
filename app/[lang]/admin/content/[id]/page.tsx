import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { siteConfig } from "@/config/site";
import { PageEditor } from "@/features/cms/components/page-editor";
import { blogLinkTargets } from "@/features/admin/components/blog-targets";
import { cmsApi } from "@/lib/api/cms";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("cms.pages.edit") };
}

async function EditContentPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("pages.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t }, page, revisions, targets, pages] = await Promise.all([getI18n(), cmsApi().pages.get(id), cmsApi().pages.revisions(id), blogLinkTargets(), cmsApi().pages.list({ page: 1, pageSize: 200, status: "published" })]);
  if (!page) return <NotFoundPanel />;
  const has = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const links = [...pages.items.filter((item) => item.id !== id).map((item) => ({ title: item.title, path: `/pages/${item.slug}` })), ...targets.filter((target) => target.locale === "any").map((target) => ({ title: target.title, path: target.path }))];
  return (
    <>
      <PageHeader back={{ href: "/admin/content", label: t("admin.nav.websiteContent") }} title={page.draft.translations.en?.title || page.draft.translations.bn?.title || t("cms.pages.edit")} description={t(`cms.pages.kinds.${page.kind}`)} />
      <PageEditor
        key={`${page.version}-${page.updatedAt}`}
        page={page}
        revisions={revisions}
        siteUrl={siteConfig.url}
        linkTargets={links}
        can={{ edit: has("pages.edit"), publish: has("pages.publish"), unpublish: has("pages.unpublish"), restore: has("pages.restore"), delete: has("pages.delete") }}
      />
    </>
  );
}

export default adminPage(EditContentPage);
