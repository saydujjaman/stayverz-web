import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { MetricCard, MetricGrid, NoAccess, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { FormDialog } from "@/components/admin/form-dialog";
import { serverEnv } from "@/config/env";
import { adjustReferralAction, decideReferralAction, simulateSignupAction } from "@/features/admin/referral-actions";
import { SubNav } from "@/components/admin/sub-nav";
import { reviewReferralAction } from "@/features/admin/ops-actions";
import { referralTabs } from "@/features/admin/ops-tabs";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { REFERRAL_DIRECTIONS, type Referral } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.referrals") };
}

async function ReferralsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("referrals.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page, stats] = await Promise.all([getI18n(), adminOpsApi().referrals.list(readListQuery(params, { sort: "createdAt", dir: "desc" })), adminOpsApi().referrals.analytics()]);
  const columns: Column<Referral>[] = [
    { key: "code", header: t("admin.ops.code"), cell: (row) => <code className="text-small">{row.code}</code>, sort: "code" },
    { key: "direction", header: t("admin.ops.direction"), cell: (row) => t(`admin.ops.directionName.${row.direction}`) },
    { key: "people", header: t("admin.ops.referrerReferee"), cell: (row) => <span><TextLink href={`/admin/users/${row.referrer.id}`}>{row.referrer.name}</TextLink>{" → "}<TextLink href={`/admin/users/${row.referee.id}`}>{row.referee.name}</TextLink></span> },
    { key: "bookings", header: t("admin.referral.booking"), cell: (row) => (row.bookingCode ? <TextLink href={`/admin/reservations/${row.bookingId}`}>{row.bookingCode}</TextLink> : "—"), desktopOnly: true },
    { key: "reward", header: t("admin.ops.rewards"), cell: (row) => `${format.money(row.referrerReward)} / ${format.money(row.refereeReward)}`, align: "right", desktopOnly: true },
    {
      key: "status",
      header: t("admin.common.status"),
      cell: (row) => (
        <span className="flex flex-col gap-0.5">
          <StatusBadge status={row.status} />
          {row.flags.length ? <span className="text-caption text-warning">{row.flags.map((flag) => t(`admin.ops.flag.${flag}`)).join(", ")}</span> : null}
          {row.history?.length ? <span className="max-w-[220px] truncate text-caption text-ink-subtle" title={row.history.map((event) => `${event.at.slice(0, 16).replace("T", " ")} ${event.status} · ${event.by}: ${event.note}`).join("\n")}>{row.history[row.history.length - 1]!.note}</span> : null}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {row.status === "flagged" ? (
            <>
              <ActionButton action={reviewReferralAction.bind(null, row.id, "cleared")} label={t("admin.ops.clearFlag")} confirmTitle={t("admin.ops.clearFlagTitle", { code: row.code })} reason="required" successMessage={t("admin.ops.actionSaved")} />
              <ActionButton action={reviewReferralAction.bind(null, row.id, "void")} label={t("admin.referral.reject")} confirmTitle={t("admin.ops.voidReferralTitle", { code: row.code })} confirmBody={t("admin.ops.voidReferralBody")} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} />
            </>
          ) : null}
          {row.status === "pending" ? <ActionButton action={decideReferralAction.bind(null, row.id, "rejected")} label={t("admin.referral.reject")} confirmTitle={t("admin.ops.voidReferralTitle", { code: row.code })} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "approved" ? <ActionButton action={decideReferralAction.bind(null, row.id, "approved")} label={t("admin.referral.credit")} confirmTitle={t("admin.referral.creditTitle")} reason="required" variant="primary" successMessage={t("admin.ops.actionSaved")} /> : null}
          {row.status === "credited" ? <ActionButton action={decideReferralAction.bind(null, row.id, "withdrawn")} label={t("admin.referral.withdraw")} confirmTitle={t("admin.referral.withdrawTitle")} confirmBody={t("admin.referral.withdrawBody")} reason="required" variant="danger" successMessage={t("admin.ops.actionSaved")} /> : null}
          <FormDialog action={adjustReferralAction.bind(null, row.id)} label={t("admin.referral.adjust")} title={t("admin.referral.adjustTitle", { name: row.referrer.name })} description={t("admin.referral.adjustHelp")} fields={[{ name: "amount", label: t("admin.referral.amount"), type: "number", required: true, min: -50000, max: 50000 }]} successMessage={t("admin.ops.actionSaved")} variant="ghost" />
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.nav.referrals")}
        description={t("admin.ops.referralsHelp")}
        actions={
          serverEnv.dataSource === "mock" ? (
            <FormDialog
              action={simulateSignupAction}
              label={t("admin.referral.simulate")}
              title={t("admin.referral.simulateTitle")}
              description={t("admin.referral.simulateHelp")}
              fields={[
                { name: "code", label: t("admin.referral.codeField"), type: "text", required: true },
                { name: "name", label: t("admin.users.name"), type: "text", required: true },
                { name: "email", label: t("admin.users.email"), type: "text", required: true },
                { name: "phone", label: t("admin.users.phone"), type: "text" },
                { name: "signals", label: t("admin.referral.signals"), type: "checkboxes", options: [{ value: "same_device", label: t("admin.ops.flag.same_device") }, { value: "same_payment", label: t("admin.ops.flag.same_payment") }] },
              ]}
              successMessage={t("admin.referral.simulated")}
            />
          ) : null
        }
      />
      <SubNav current="/admin/referrals" items={referralTabs(t)} />
      <MetricGrid>
        <MetricCard label={t("admin.referral.total")} value={format.number(stats.total)} />
        <MetricCard label={t("admin.referral.conversion")} value={format.percent(stats.conversionRate)} />
        <MetricCard label={t("admin.referral.creditedAmount")} value={format.money(stats.creditedAmount)} tone="success" />
        <MetricCard label={t("admin.referral.review")} value={format.number(stats.pendingReview)} tone={stats.pendingReview ? "warning" : "neutral"} href="/admin/referrals?status=flagged" />
      </MetricGrid>
      {stats.topReferrers.length ? (
        <p className="mb-4 mt-3 text-small text-ink-secondary">
          {t("admin.referral.top")}: {stats.topReferrers.map((item) => `${item.name} (${format.number(item.referred)} · ${format.money(item.earned)})`).join(", ")}
        </p>
      ) : null}
      <FilterTabs pathname="/admin/referrals" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["flagged", "pending", "approved", "credited", "rejected", "withdrawn"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.ops.searchReferrals")} dateRange filters={[{ name: "type", label: t("admin.ops.direction"), multiple: true, options: REFERRAL_DIRECTIONS.map((value) => ({ value, label: t(`admin.ops.directionName.${value}`) })) }]} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/referrals" params={params} />
    </>
  );
}

export default adminPage(ReferralsPage);
