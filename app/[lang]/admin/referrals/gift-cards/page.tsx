import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { disableGiftCardAction, issueGiftCardAction } from "@/features/admin/ops-actions";
import { referralTabs } from "@/features/admin/ops-tabs";
import { adminApi, adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { GiftCard } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.tab.giftCards") };
}

async function GiftCardsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("referrals.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page, guests] = await Promise.all([
    getI18n(),
    adminOpsApi().referrals.giftCards(readListQuery(params, { sort: "createdAt", dir: "desc" })),
    adminApi().users.list({ page: 1, pageSize: 200, role: "guest", sort: "name", dir: "asc" }),
  ]);
  const columns: Column<GiftCard>[] = [
    { key: "code", header: t("admin.ops.code"), cell: (row) => <code className="text-small">{row.code}</code>, sort: "code" },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right" },
    { key: "balance", header: t("admin.ops.balance"), cell: (row) => format.money(row.balance), align: "right" },
    { key: "issuedTo", header: t("admin.ops.issuedTo"), cell: (row) => row.issuedTo?.name ?? t("admin.ops.unassigned"), desktopOnly: true },
    { key: "expires", header: t("admin.ops.expires"), cell: (row) => format.date(row.expiresAt, "dayMonth"), sort: "expiresAt", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => (row.status === "active" ? <ActionButton action={disableGiftCardAction.bind(null, row.id)} label={t("admin.actions.disable")} confirmTitle={t("admin.ops.disableGiftCard", { code: row.code })} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null),
    },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.nav.referrals")}
        description={t("admin.ops.giftCardsHelp")}
        actions={
          <FormDialog
            action={issueGiftCardAction}
            label={t("admin.ops.issueGiftCard")}
            title={t("admin.ops.issueGiftCard")}
            variant="primary"
            fields={[
              { name: "amount", label: t("admin.ops.amountBdt"), type: "number", required: true, min: 100 },
              { name: "expiresAt", label: t("admin.ops.expires"), type: "date", required: true },
              { name: "issuedToId", label: t("admin.ops.issuedTo"), type: "select", helper: t("admin.ops.issuedToHelp"), options: guests.items.map((user) => ({ value: user.id, label: user.name })) },
            ]}
            successMessage={t("admin.ops.giftCardIssued")}
          />
        }
      />
      <SubNav current="/admin/referrals/gift-cards" items={referralTabs(t)} />
      <FilterTabs pathname="/admin/referrals/gift-cards" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["active", "redeemed", "expired", "disabled"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.ops.searchGiftCards")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/referrals/gift-cards" params={params} />
    </>
  );
}

export default adminPage(GiftCardsPage);
