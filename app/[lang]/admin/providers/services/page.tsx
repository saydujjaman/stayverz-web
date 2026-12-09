import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { setServiceStatusAction, updateServiceAction } from "@/features/admin/ops-actions";
import { providerTabs } from "@/features/admin/ops-tabs";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { ServiceItem } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.tab.services") };
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

async function ServicesPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("providers.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminOpsApi().providers.services(readListQuery(params, { sort: "createdAt", dir: "desc" }))]);
  const dayName = (day: number) => t(`admin.ops.weekday.${WEEKDAYS[day] ?? 0}`);
  const columns: Column<ServiceItem>[] = [
    { key: "title", header: t("admin.ops.serviceListing"), cell: (row) => <span className="flex flex-col"><span className="font-medium text-ink">{row.title}</span><span className="text-caption text-ink-subtle">{row.providerName} · {t(`admin.ops.kind.${row.kind}`)}</span></span>, sort: "title" },
    { key: "price", header: t("admin.ops.price"), cell: (row) => `${format.money(row.price)} ${t(`admin.ops.unit.${row.unit}`)}`, sort: "price", align: "right" },
    { key: "days", header: t("admin.ops.availability"), cell: (row) => row.days.map(dayName).join(", "), desktopOnly: true },
    { key: "reports", header: t("admin.ops.reportsCount"), cell: (row) => (row.reports ? <span className="font-semibold text-warning">{format.number(row.reports)}</span> : "0"), align: "right", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <span className="flex flex-col gap-0.5"><StatusBadge status={row.status} />{row.statusReason ? <span className="text-caption text-ink-subtle">{row.statusReason}</span> : null}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <FormDialog
            action={updateServiceAction.bind(null, row.id)}
            label={t("admin.ops.editPricing")}
            title={t("admin.ops.editPricingTitle", { title: row.title })}
            reason="optional"
            fields={[
              { name: "price", label: t("admin.ops.priceBdt"), type: "number", required: true, initial: String(row.price) },
              { name: "days", label: t("admin.ops.availability"), type: "checkboxes", initial: row.days.join(","), options: WEEKDAYS.map((day) => ({ value: String(day), label: dayName(day) })) },
            ]}
            successMessage={t("admin.ops.actionSaved")}
          />
          {row.status !== "approved" ? <ActionButton action={setServiceStatusAction.bind(null, row.id, "approved")} label={t("admin.ops.action.approve")} confirmTitle={t("admin.ops.approveService", { title: row.title })} variant="primary" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "pending" ? <ActionButton action={setServiceStatusAction.bind(null, row.id, "rejected")} label={t("admin.ops.action.reject")} confirmTitle={t("admin.ops.rejectService", { title: row.title })} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "approved" ? <ActionButton action={setServiceStatusAction.bind(null, row.id, "suspended")} label={t("admin.ops.suspend")} confirmTitle={t("admin.ops.suspendService", { title: row.title })} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.providers")} description={t("admin.ops.servicesHelp")} />
      <SubNav current="/admin/providers/services" items={providerTabs(t)} />
      <FilterTabs pathname="/admin/providers/services" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["pending", "approved", "suspended", "rejected"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.ops.searchServices")} filters={[{ name: "type", label: t("admin.common.type"), options: (["assistance", "experience"] as const).map((value) => ({ value, label: t(`admin.ops.kind.${value}`) })) }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/providers/services" params={params} />
    </>
  );
}

export default adminPage(ServicesPage);
