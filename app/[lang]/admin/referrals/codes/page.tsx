import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubNav } from "@/components/admin/sub-nav";
import { NoAccess, PageHeader, TextLink } from "@/components/admin/ui";
import { referralTabs } from "@/features/admin/ops-tabs";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { ReferralCode } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.referral.codesTab") };
}

async function ReferralCodesPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("referrals.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminOpsApi().referrals.codes(readListQuery(params, { sort: "name", dir: "asc" }))]);
  const columns: Column<ReferralCode>[] = [
    { key: "user", header: t("admin.users.name"), cell: (row) => <TextLink href={`/admin/users/${row.userId}`}>{row.name}</TextLink> },
    { key: "role", header: t("admin.users.role"), cell: (row) => t(`admin.referral.role.${row.role}`), desktopOnly: true },
    { key: "code", header: t("admin.ops.code"), cell: (row) => <code className="select-all text-small font-semibold">{row.code}</code> },
    { key: "url", header: t("admin.referral.link"), cell: (row) => <code className="select-all text-caption text-ink-secondary">{row.url}</code>, desktopOnly: true },
    { key: "referred", header: t("admin.referral.referred"), cell: (row) => format.number(row.referred), align: "right" },
    { key: "earned", header: t("admin.referral.earned"), cell: (row) => format.money(row.earned), align: "right", desktopOnly: true },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.referrals")} description={t("admin.referral.codesHelp")} />
      <SubNav current="/admin/referrals/codes" items={referralTabs(t)} />
      <FilterTabs pathname="/admin/referrals/codes" params={params} name="role" options={[{ value: "", label: t("admin.common.all") }, ...(["guest", "host", "co_host"] as const).map((value) => ({ value, label: t(`admin.referral.role.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.referral.searchCodes")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.userId} pathname="/admin/referrals/codes" params={params} />
    </>
  );
}

export default adminPage(ReferralCodesPage);
