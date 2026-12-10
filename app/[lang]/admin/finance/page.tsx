/*
 * File: app/[lang]/admin/finance/page.tsx — the finance overview (/admin/finance).
 *
 * Why: one look at money in and out, what Stayverz keeps, what hosts are waiting for and the rates in use.
 * Data: with Finance live (web Sprint 6) GET /v1/admin/finance/overview, shown by LiveMoneyOverview
 * (features/admin/components/live-money.tsx); with sample data the original page. Needs finance.view.
 */
import type { Metadata } from "next";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { Delta, MetricCard, MetricGrid, NoAccess, PageHeader, Panel, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { CommissionForm } from "@/features/admin/components/commission-form";
import { AuditList } from "@/features/admin/components/audit-list";
import { adminApi, liveMoney } from "@/lib/api/admin";
import { LiveMoneyOverview } from "@/features/admin/components/live-money";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { monthChange } from "@/lib/admin/month-change";
import { todayInDhaka } from "@/lib/admin/format";
import { addMonths, monthOf } from "@/lib/dates/iso-date";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.financeOverview") };
}

async function FinancePage() {
  const { staff, allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  // web Sprint 6: with Finance live, the Stayverz API's figures
  const live = await liveMoney.overview();
  if (live) return <LiveMoneyOverview data={live} i18n={await getI18n()} />;
  const [{ t, format }, finance, activity] = await Promise.all([
    getI18n(),
    adminApi().finance.overview(),
    hasPermission(staff.permissions, "audit.view") ? adminApi().audit.list({ q: "", type: "payout", page: 1, pageSize: 6 }) : null,
  ]);
  // Same comparison as the overview: the last completed month against the one before it.
  const lastMonth = addMonths(monthOf(todayInDhaka()), -1);
  const period = { current: format.month(lastMonth, "monthShort"), previous: format.month(addMonths(lastMonth, -1), "monthShort") };
  const grossChange = monthChange(finance.monthly, lastMonth, (row) => row.gross);
  const commissionChange = monthChange(finance.monthly, lastMonth, (row) => row.commission);
  return (
    <>
      <PageHeader title={t("admin.finance.title")} description={t("admin.finance.subtitle")} />
      <div className="admin-stagger">
      <MetricGrid>
        <MetricCard label={t("admin.finance.gross")} value={format.money(finance.gross)} note={t("admin.finance.grossNote")} delta={grossChange !== null ? <Delta value={grossChange} label={t("admin.overview.vsLastMonth", period)} /> : undefined} />
        <MetricCard label={t("admin.finance.commission")} value={format.money(finance.commission)} note={t("admin.finance.hostCommissionNote", { rate: format.percent(finance.commissionSettings.hostCommissionRate) })} delta={commissionChange !== null ? <Delta value={commissionChange} label={t("admin.overview.vsLastMonth", period)} /> : undefined} />
        <MetricCard label={t("admin.finance.serviceFees")} value={format.money(finance.serviceFees)} note={t("admin.finance.serviceFeeNote", { rate: format.percent(finance.commissionSettings.guestServiceFeeRate) })} />
        <MetricCard label={t("admin.finance.platformRevenue")} value={format.money(finance.net)} note={t("admin.finance.netNote")} tone="success" />
        <MetricCard label={t("admin.finance.payoutsPending")} value={format.money(finance.payoutsPending)} tone="warning" href="/admin/finance/payouts?status=pending" />
        <MetricCard label={t("admin.finance.payoutsCompleted")} value={format.money(finance.payoutsCompleted)} tone="success" href="/admin/finance/payouts?status=completed" />
        <MetricCard label={t("admin.finance.payoutsFailed")} value={format.money(finance.payoutsFailed)} tone={finance.payoutsFailed ? "danger" : "neutral"} href="/admin/finance/payouts?status=failed" />
        <MetricCard label={t("admin.finance.refunds")} value={format.money(finance.refunds)} note={t("admin.finance.chargesKept", { amount: format.money(finance.cancellationCharges) })} href="/admin/finance/refunds" />
      </MetricGrid>
      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={t("admin.finance.monthlyRevenue")} description={t("admin.finance.monthlyRevenueHelp")}>
          <RevenueChart data={finance.monthly} />
        </Panel>
        <Panel title={t("admin.finance.commissionTitle")} description={t("admin.finance.commissionHelp")}>
          <CommissionForm initial={finance.commissionSettings} editable={hasPermission(staff.permissions, "finance.commission")} />
        </Panel>
      </div>
      {activity ? (
        <Panel className="mt-6" title={t("admin.finance.activity")} actions={<TextLink href="/admin/audit?type=payout">{t("admin.actions.viewAll")}</TextLink>} flush>
          <AuditList entries={activity.items} />
        </Panel>
      ) : null}
      </div>
    </>
  );
}

export default adminPage(FinancePage);
