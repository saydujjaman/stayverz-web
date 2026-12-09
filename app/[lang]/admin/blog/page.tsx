import { FolderTree, Plus, Star } from "lucide-react";
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { seoReport } from "@/lib/blog/seo-score";
import { getI18n } from "@/lib/i18n/server";
import type { BlogPost } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.blog") };
}

async function BlogPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("blog.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page, taxonomy] = await Promise.all([getI18n(), adminApi().blog.list(readListQuery(params)), adminApi().blog.taxonomy()]);
  const columns: Column<BlogPost>[] = [
    { key: "title", header: t("admin.blog.articleTitle"), cell: (row) => <span className="inline-flex items-center gap-1.5">{row.featured ? <Star className="size-3.5 shrink-0 fill-warning text-warning" aria-label={t("cms.fields.featured")} /> : null}{row.title}{row.hasUnpublishedChanges && row.status === "published" ? <span className="text-caption text-warning">· {t("cms.lifecycle.pendingShort")}</span> : null}</span>, sort: "title" },
    { key: "locale", header: t("admin.blog.language"), cell: (row) => (row.locale === "bn" ? "বাংলা" : "English") },
    { key: "category", header: t("admin.blog.category"), cell: (row) => taxonomy.categories.find((category) => category.id === row.categoryId)?.name[row.locale] ?? "—", desktopOnly: true },
    { key: "seo", header: t("admin.blog.seoScore"), cell: (row) => format.number(seoReport(row, { slugAvailable: true }).score), align: "right", desktopOnly: true },
    { key: "updated", header: t("admin.common.updated"), cell: (row) => format.date(dayOf(row.updatedAt), "dayMonthYear"), sort: "updatedAt" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.blog.title")}
        description={t("admin.blog.subtitle")}
        actions={
          <>
            <ButtonLink href="/admin/blog/taxonomy" variant="secondary" size="sm" leadingIcon={<FolderTree className="size-4" aria-hidden="true" />}>{t("admin.blog.taxonomy")}</ButtonLink>
            {hasPermission(staff.permissions, "blog.create") ? <ButtonLink href="/admin/blog/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.blog.newArticle")}</ButtonLink> : null}
          </>
        }
      />
      <FilterTabs pathname="/admin/blog" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["published", "scheduled", "draft", "unpublished", "archived"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar
        placeholder={t("admin.blog.search")}
        filters={[
          { name: "type", label: t("admin.blog.allLanguages"), options: [{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }] },
          { name: "role", multiple: true, label: t("admin.blog.allCategories"), options: taxonomy.categories.map((category) => ({ value: category.id, label: category.name.en })) },
        ]}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/blog/${row.id}`} pathname="/admin/blog" params={params} />
    </>
  );
}

export default adminPage(BlogPage);
