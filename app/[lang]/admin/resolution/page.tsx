import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Claim } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.resolution") };
}

async function ResolutionPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("resolution.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminOpsApi().claims.list(readListQuery(params, { sort: "filedAt", dir: "desc" }))]);
  const now = new Date().toISOString();
  const open = (row: Claim) => !["approved", "partially_approved", "rejected", "closed"].includes(row.status);
  const columns: Column<Claim>[] = [
    { key: "code", header: t("admin.ops.case"), cell: (row) => row.code, sort: "code" },
    { key: "kind", header: t("admin.common.type"), cell: (row) => t(`admin.ops.claimKind.${row.kind}`) },
    { key: "reservation", header: t("admin.common.reservation"), cell: (row) => <TextLink href={`/admin/reservations/${row.reservationId}`}>{row.reservationCode}</TextLink>, desktopOnly: true },
    { key: "parties", header: t("admin.ops.parties"), cell: (row) => `${row.host.name} / ${row.guest.name}`, desktopOnly: true },
    { key: "amount", header: t("admin.ops.requested"), cell: (row) => (row.requestedAmount ? format.money(row.requestedAmount) : "—"), sort: "requestedAmount", align: "right" },
    { key: "response", header: t("admin.ops.guestResponse"), cell: (row) => <StatusBadge status={row.guestResponse} />, desktopOnly: true },
    {
      key: "deadline",
      header: t("admin.ops.decideBy"),
      cell: (row) => <span className={open(row) && row.decideBy < now ? "font-semibold text-danger" : undefined}>{format.date(dayOf(row.decideBy), "dayMonth")}</span>,
      sort: "decideBy",
      desktopOnly: true,
    },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.resolution")} description={t("admin.ops.resolutionHelp")} />
      <FilterTabs
        pathname="/admin/resolution"
        params={params}
        name="status"
        options={[{ value: "", label: t("admin.common.all") }, ...(["awaiting_guest", "escalated", "under_review", "approved", "partially_approved", "rejected", "closed"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]}
      />
      <ListToolbar placeholder={t("admin.ops.searchClaims")} dateRange filters={[{ name: "type", label: t("admin.common.type"), multiple: true, options: (["damage", "money_request", "complaint"] as const).map((value) => ({ value, label: t(`admin.ops.claimKind.${value}`) })) }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/resolution/${row.id}`} pathname="/admin/resolution" params={params} />
    </>
  );
}

export default adminPage(ResolutionPage);
