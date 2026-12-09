import type { Metadata } from "next";
import { Pagination } from "@/components/admin/data-table";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { MediaLibrary } from "@/features/cms/components/media-library";
import { cmsApi } from "@/lib/api/cms";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.mediaLibrary") };
}

async function MediaLibraryPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("media.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const query = { ...readListQuery(params), pageSize: 24 };
  const [{ t }, page] = await Promise.all([getI18n(), cmsApi().media.list(query)]);
  return (
    <>
      <PageHeader back={{ href: "/admin/content", label: t("admin.nav.websiteContent") }} title={t("admin.nav.mediaLibrary")} description={t("cms.media.subtitle")} />
      <MediaLibrary items={page.items} query={query.q ?? ""} />
      <Pagination page={page} pathname="/admin/content/media" params={params} />
    </>
  );
}

export default adminPage(MediaLibraryPage);
