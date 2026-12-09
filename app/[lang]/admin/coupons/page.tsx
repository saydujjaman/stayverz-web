import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { couponState, readListQuery, todayInDhaka } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Coupon } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.coupons") };
}

async function CouponsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().coupons.list(readListQuery(params))]);
  const today = todayInDhaka();
  const columns: Column<Coupon>[] = [
    { key: "code", header: t("admin.coupons.code"), cell: (row) => <span className="font-mono">{row.code}</span>, sort: "code" },
    { key: "discount", header: t("admin.coupons.discount"), cell: (row) => (row.type === "percent" ? `${format.number(row.value)}%` : format.money(row.value)) },
    { key: "period", header: t("admin.coupons.period"), cell: (row) => `${format.date(row.startsAt, "dayMonth")} – ${format.date(row.expiresAt, "dayMonthYear")}`, desktopOnly: true },
    { key: "used", header: t("admin.coupons.used"), cell: (row) => (row.usageLimit ? `${format.number(row.usedCount)} / ${format.number(row.usageLimit)}` : format.number(row.usedCount)), sort: "usedCount", align: "right" },
    { key: "discountTotal", header: t("admin.coupons.totalDiscount"), cell: (row) => format.money(row.totalDiscount), sort: "totalDiscount", align: "right", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={couponState(row, today)} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.coupons.title")} description={t("admin.coupons.subtitle")} actions={<ButtonLink href="/admin/coupons/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.coupons.create")}</ButtonLink>} />
      <FilterTabs pathname="/admin/coupons" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["active", "scheduled", "expired", "inactive", "exhausted"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.coupons.search")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/coupons/${row.id}`} pathname="/admin/coupons" params={params} />
    </>
  );
}

export default adminPage(CouponsPage);
