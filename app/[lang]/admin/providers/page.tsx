import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { setProviderStatusAction } from "@/features/admin/ops-actions";
import { providerTabs } from "@/features/admin/ops-tabs";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Provider } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.providers") };
}

async function ProvidersPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("providers.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const api = adminOpsApi();
  const [{ t, format, language }, page, categories] = await Promise.all([getI18n(), api.providers.list(readListQuery(params, { sort: "appliedAt", dir: "desc" })), api.providers.categories()]);
  const categoryName = (id: string) => {
    const category = categories.find((item) => item.id === id);
    return category ? (language.code === "bn" ? category.nameBn : category.name) : id;
  };
  const columns: Column<Provider>[] = [
    { key: "name", header: t("admin.ops.provider"), cell: (row) => <span className="flex flex-col"><span className="font-medium text-ink">{row.name}</span><span className="text-caption text-ink-subtle">{row.email} · {row.phone}</span></span>, sort: "name" },
    { key: "categories", header: t("admin.ops.tab.categories"), cell: (row) => row.categoryIds.map(categoryName).join(", "), desktopOnly: true },
    { key: "area", header: t("admin.ops.area"), cell: (row) => row.area, desktopOnly: true },
    { key: "applied", header: t("admin.ops.applied"), cell: (row) => format.date(dayOf(row.appliedAt), "dayMonth"), sort: "appliedAt", desktopOnly: true },
    { key: "documents", header: t("admin.ops.documents"), cell: (row) => t("admin.ops.documentCount", { count: format.number(row.documents.length) }), desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <span className="flex flex-col gap-0.5"><StatusBadge status={row.status} />{row.statusReason ? <span className="text-caption text-ink-subtle">{row.statusReason}</span> : null}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {row.status !== "verified" ? <ActionButton action={setProviderStatusAction.bind(null, row.id, "verified")} label={row.status === "suspended" ? t("admin.ops.reinstate") : t("admin.ops.verify")} confirmTitle={t("admin.ops.verifyProvider", { name: row.name })} confirmBody={t("admin.ops.verifyProviderBody")} variant="primary" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "pending" ? <ActionButton action={setProviderStatusAction.bind(null, row.id, "rejected")} label={t("admin.ops.action.reject")} confirmTitle={t("admin.ops.rejectProvider", { name: row.name })} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "verified" ? <ActionButton action={setProviderStatusAction.bind(null, row.id, "suspended")} label={t("admin.ops.suspend")} confirmTitle={t("admin.ops.suspendProvider", { name: row.name })} confirmBody={t("admin.ops.suspendProviderBody")} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.providers")} description={t("admin.ops.providersHelp")} />
      <SubNav current="/admin/providers" items={providerTabs(t)} />
      <FilterTabs pathname="/admin/providers" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["pending", "verified", "suspended", "rejected"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.ops.searchProviders")} filters={[{ name: "type", label: t("admin.ops.tab.categories"), multiple: true, options: categories.map((category) => ({ value: category.id, label: categoryName(category.id) })) }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/providers" params={params} />
    </>
  );
}

export default adminPage(ProvidersPage);
