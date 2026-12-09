import { BarChart3, Plus } from "lucide-react";
import type { Metadata } from "next";
import { BulkBar, BulkSelection, RowSelect } from "@/components/admin/bulk";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { bulkBannerAction } from "@/features/promo/actions";
import { PromoNav } from "@/features/promo/components/promo-nav";
import { promoApi } from "@/lib/api/promo";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { PROMO_STATUSES, type PromoBanner } from "@/types/promo";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.promoBanners") };
}

async function PromoBannersPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("promos.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const campaign = typeof params.campaign === "string" ? params.campaign : undefined;
  const [{ t, format }, page, placements, campaigns] = await Promise.all([getI18n(), promoApi().banners.list({ ...readListQuery(params), campaign }), promoApi().placements.list(), promoApi().banners.campaigns()]);
  const canPublish = hasPermission(staff.permissions, "promos.publish");
  const placementName = (key: string) => placements.find((placement) => placement.key === key)?.name ?? key;
  const when = (value: string | null) => (value ? format.date(dayOf(value), "dayMonthYear") : "…");
  const columns: Column<PromoBanner>[] = [
    ...(canPublish ? [{ key: "select", header: t("admin.bulk.select"), control: true, cell: (row: PromoBanner) => <RowSelect id={row.id} label={row.internalName} /> }] : []),
    {
      key: "name",
      header: t("promo.fields.internalName"),
      sort: "internalName",
      cell: (row) => (
        <span className="flex items-center gap-3">
          {row.desktopImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- media library thumbnail
            <img src={row.desktopImage.url} alt="" className="h-10 w-16 shrink-0 rounded-sm bg-surface-subtle object-cover" loading="lazy" />
          ) : (
            <span className="h-10 w-16 shrink-0 rounded-sm border border-dashed border-border" aria-hidden="true" />
          )}
          <span className="grid min-w-0">
            <span className="truncate font-medium">{row.internalName}</span>
            <span className="truncate text-caption text-ink-subtle">{row.title || "—"}{row.campaign ? ` · ${row.campaign}` : ""}</span>
          </span>
        </span>
      ),
    },
    { key: "placements", header: t("promo.fields.placements"), desktopOnly: true, cell: (row) => <span className="text-small">{row.placements.map(placementName).join(", ") || "—"}</span> },
    { key: "locale", header: t("admin.blog.language"), cell: (row) => (row.locale === "bn" ? "বাংলা" : "English"), desktopOnly: true },
    { key: "schedule", header: t("promo.fields.schedule"), desktopOnly: true, cell: (row) => <span className="text-small tabular-nums">{when(row.startsAt)} – {row.endsAt ? when(row.endsAt) : t("promo.noEnd")}</span> },
    { key: "priority", header: t("promo.fields.priority"), align: "right", sort: "priority", desktopOnly: true, cell: (row) => format.number(row.priority) },
    { key: "updated", header: t("admin.common.updated"), sort: "updatedAt", cell: (row) => format.date(dayOf(row.updatedAt), "dayMonthYear") },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader
        title={t("promo.title")}
        description={t("promo.subtitle")}
        actions={
          <>
            <ButtonLink href="/admin/promos/analytics" variant="secondary" size="sm" leadingIcon={<BarChart3 className="size-4" aria-hidden="true" />}>{t("promo.nav.analytics")}</ButtonLink>
            {hasPermission(staff.permissions, "promos.manage") ? <ButtonLink href="/admin/promos/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("promo.new")}</ButtonLink> : null}
          </>
        }
      />
      <PromoNav current="/admin/promos" />
      <FilterTabs pathname="/admin/promos" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...PROMO_STATUSES.map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar
        placeholder={t("promo.search")}
        filters={[
          { name: "type", label: t("admin.blog.allLanguages"), options: [{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }] },
          { name: "role", multiple: true, label: t("promo.allPlacements"), options: placements.map((placement) => ({ value: placement.key, label: placement.name })) },
          { name: "campaign", label: t("promo.allCampaigns"), options: campaigns.map((value) => ({ value, label: value })) },
        ]}
      />
      <BulkSelection>
        {canPublish ? (
          <BulkBar
            pageIds={page.items.map((row) => row.id)}
            action={bulkBannerAction}
            options={[
              { value: "publish", label: t("promo.actions.publish"), confirmTitle: t("promo.bulk.publish"), reason: "optional" },
              { value: "unpublish", label: t("promo.actions.unpublish"), confirmTitle: t("promo.bulk.unpublish"), reason: "optional", variant: "secondary" },
              { value: "archive", label: t("promo.actions.archive"), confirmTitle: t("promo.bulk.archive"), reason: "required", variant: "danger" },
            ]}
          />
        ) : null}
        <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/promos/${row.id}`} pathname="/admin/promos" params={params} emptyTitle={t("promo.empty")} />
      </BulkSelection>
    </>
  );
}

export default adminPage(PromoBannersPage);
