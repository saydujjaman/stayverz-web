import { Images, Lock, Plus } from "lucide-react";
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { cmsApi } from "@/lib/api/cms";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { ContentPageSummary } from "@/types/cms";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.websiteContent") };
}

async function WebsiteContentPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("pages.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), cmsApi().pages.list(readListQuery(params))]);
  const languages = (locales: string[]) => (locales.length ? locales.map((locale) => locale.toUpperCase()).join(" · ") : "—");
  const columns: Column<ContentPageSummary>[] = [
    {
      key: "title",
      header: t("cms.pages.pageTitle"),
      cell: (row) => (
        <span className="grid">
          <span className="inline-flex items-center gap-1.5 font-medium">
            {row.protected ? <Lock className="size-3.5 shrink-0 text-ink-subtle" aria-label={t("cms.pages.protected")} /> : null}
            {row.title || t("admin.blog.untitled")}
          </span>
          <span className="text-caption text-ink-subtle">/pages/{row.slug}</span>
        </span>
      ),
      sort: "title",
    },
    { key: "kind", header: t("cms.pages.kind"), cell: (row) => t(`cms.pages.kinds.${row.kind}`), desktopOnly: true },
    { key: "live", header: t("cms.pages.liveLanguages"), cell: (row) => languages(row.publishedLocales), desktopOnly: true },
    { key: "pending", header: t("cms.pages.pending"), cell: (row) => (row.unpublishedChanges.length ? <span className="text-warning">{languages(row.unpublishedChanges)}</span> : "—"), desktopOnly: true },
    { key: "updated", header: t("admin.common.updated"), cell: (row) => <span className="grid"><span>{format.date(dayOf(row.updatedAt), "dayMonthYear")}</span>{row.updatedBy ? <span className="text-caption text-ink-subtle">{row.updatedBy.name}</span> : null}</span>, sort: "updatedAt" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader
        title={t("cms.pages.title")}
        description={t("cms.pages.subtitle")}
        actions={
          <>
            {hasPermission(staff.permissions, "media.manage") ? <ButtonLink href="/admin/content/media" variant="secondary" size="sm" leadingIcon={<Images className="size-4" aria-hidden="true" />}>{t("admin.nav.mediaLibrary")}</ButtonLink> : null}
            {hasPermission(staff.permissions, "pages.create") ? <ButtonLink href="/admin/content/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("cms.pages.new")}</ButtonLink> : null}
          </>
        }
      />
      <FilterTabs pathname="/admin/content" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["published", "draft", "unpublished", "archived"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("cms.pages.search")} filters={[{ name: "type", label: t("admin.blog.allLanguages"), options: [{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }] }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/content/${row.id}`} pathname="/admin/content" params={params} />
    </>
  );
}

export default adminPage(WebsiteContentPage);
