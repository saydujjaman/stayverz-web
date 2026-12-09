import type { Metadata } from "next";
import { DataTable, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, TextLink } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { grantCreditAction } from "@/features/admin/ops-actions";
import { referralTabs } from "@/features/admin/ops-tabs";
import { adminApi, adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { Wallet } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.tab.wallets") };
}

async function WalletsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("referrals.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page, people] = await Promise.all([
    getI18n(),
    adminOpsApi().referrals.wallets(readListQuery(params, { sort: "name", dir: "asc" })),
    adminApi().users.list({ page: 1, pageSize: 200, sort: "name", dir: "asc" }),
  ]);
  const money = (value: number) => (value ? format.money(value) : "—");
  const columns: Column<Wallet>[] = [
    { key: "name", header: t("admin.ops.user"), cell: (row) => <TextLink href={`/admin/users/${row.userId}`}>{row.name}</TextLink>, sort: "name" },
    { key: "loyalty", header: t("admin.ops.wallet.loyalty"), cell: (row) => money(row.balances.loyalty), align: "right" },
    { key: "referral", header: t("admin.ops.wallet.referral"), cell: (row) => money(row.balances.referral), align: "right" },
    { key: "gift", header: t("admin.ops.wallet.gift_card"), cell: (row) => money(row.balances.gift_card), align: "right", desktopOnly: true },
    { key: "travel", header: t("admin.ops.wallet.travel_credit"), cell: (row) => money(row.balances.travel_credit), align: "right", desktopOnly: true },
    { key: "refund", header: t("admin.ops.wallet.refund"), cell: (row) => money(row.balances.refund), align: "right", desktopOnly: true },
    {
      key: "expiry",
      header: t("admin.ops.nextExpiry"),
      desktopOnly: true,
      cell: (row) => {
        const next = row.entries.map((entry) => entry.expiresAt).filter((value): value is NonNullable<typeof value> => value !== null).sort()[0];
        return next ? format.date(next, "dayMonth") : "—";
      },
    },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.nav.referrals")}
        description={t("admin.ops.walletsHelp")}
        actions={
          <FormDialog
            action={grantCreditAction}
            label={t("admin.ops.grantCredit")}
            title={t("admin.ops.grantCredit")}
            description={t("admin.ops.grantCreditHelp")}
            variant="primary"
            fields={[
              { name: "userId", label: t("admin.ops.user"), type: "select", required: true, options: people.items.map((user) => ({ value: user.id, label: `${user.name} · ${t(`admin.ops.role.${user.role}`)}` })) },
              { name: "kind", label: t("admin.common.type"), type: "select", required: true, initial: "travel_credit", options: (["travel_credit", "loyalty"] as const).map((value) => ({ value, label: t(`admin.ops.wallet.${value}`) })) },
              { name: "amount", label: t("admin.ops.amountBdt"), type: "number", required: true },
              { name: "expiresAt", label: t("admin.ops.expires"), type: "date" },
            ]}
            successMessage={t("admin.ops.creditGranted")}
          />
        }
      />
      <SubNav current="/admin/referrals/wallets" items={referralTabs(t)} />
      <ListToolbar placeholder={t("admin.ops.searchWallets")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.userId} pathname="/admin/referrals/wallets" params={params} />
      <p className="mt-3 text-small text-ink-subtle">{t("admin.ops.walletRules")}</p>
    </>
  );
}

export default adminPage(WalletsPage);
