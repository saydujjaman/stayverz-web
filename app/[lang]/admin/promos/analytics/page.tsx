import type { Metadata } from "next";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { MetricCard, MetricGrid, NoAccess, PageHeader, Panel } from "@/components/admin/ui";
import { PromoNav } from "@/features/promo/components/promo-nav";
import { promoApi } from "@/lib/api/promo";
import { staffWith } from "@/lib/auth/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { PromoStatsRow } from "@/types/promo";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("promo.analytics.title") };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const param = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

async function PromoAnalyticsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("promos.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const fromParam = param(params.from);
  const toParam = param(params.to);
  const to = toParam && ISO_DAY.test(toParam) ? toParam : day(0);
  const from = fromParam && ISO_DAY.test(fromParam) && fromParam <= to ? fromParam : day(-29);
  const placement = param(params.placement);
  const campaign = param(params.campaign);
  const [{ t, format }, data, placements, campaigns] = await Promise.all([getI18n(), promoApi().analytics({ from, to, placement, campaign }), promoApi().placements.list(), promoApi().banners.campaigns()]);
  const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
  const peak = Math.max(1, ...data.daily.map((row) => row.impressions));
  const table = (title: string, rows: PromoStatsRow[]) => (
    <Panel title={title} flush>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead className="text-left text-caption text-ink-subtle">
              <tr className="border-b border-border">
                <th scope="col" className="px-5 py-2 font-medium">{t("promo.analytics.name")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("promo.stats.impressions")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("promo.stats.clicks")}</th>
                <th scope="col" className="px-5 py-2 text-right font-medium">{t("promo.stats.ctr")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border last:border-0">
                  <th scope="row" className="px-5 py-2.5 text-left font-medium text-ink">{row.label}</th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{format.number(row.impressions)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{format.number(row.clicks)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">{percent(row.ctr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-5 py-6 text-small text-ink-subtle">{t("promo.analytics.none")}</p>
      )}
    </Panel>
  );
  return (
    <>
      <PageHeader title={t("promo.analytics.title")} description={t("promo.analytics.help", { from, to })} />
      <PromoNav current="/admin/promos/analytics" />
      <ListToolbar
        placeholder={t("promo.search")}
        dateRange
        filters={[
          { name: "placement", label: t("promo.allPlacements"), options: placements.map((item) => ({ value: item.key, label: item.name })) },
          { name: "campaign", label: t("promo.allCampaigns"), options: campaigns.map((value) => ({ value, label: value })) },
        ]}
      />
      <MetricGrid>
        <MetricCard label={t("promo.stats.impressions")} value={format.number(data.totals.impressions)} />
        <MetricCard label={t("promo.stats.clicks")} value={format.number(data.totals.clicks)} />
        <MetricCard label={t("promo.stats.ctr")} value={percent(data.totals.ctr)} />
      </MetricGrid>
      <Panel title={t("promo.analytics.daily")} description={t("promo.analytics.dedupe")} className="mt-6">
        <ol className="flex h-40 items-end gap-[3px]" aria-label={t("promo.analytics.daily")}>
          {data.daily.map((row) => (
            <li key={row.date} className="group relative flex h-full flex-1 items-end" title={`${row.date}: ${format.number(row.impressions)} / ${format.number(row.clicks)}`}>
              <span className="block w-full rounded-t-sm bg-primary/70" style={{ height: `${Math.max(2, (row.impressions / peak) * 100)}%` }} />
              <span className="sr-only">{`${row.date}: ${t("promo.stats.impressions")} ${row.impressions}, ${t("promo.stats.clicks")} ${row.clicks}`}</span>
            </li>
          ))}
        </ol>
        <div className="mt-2 flex justify-between text-caption text-ink-subtle tabular-nums"><span>{from}</span><span>{to}</span></div>
      </Panel>
      <div className="mt-6 grid gap-6 wide:grid-cols-2">
        {table(t("promo.analytics.byPlacement"), data.byPlacement)}
        {table(t("promo.analytics.byCampaign"), data.byCampaign)}
      </div>
      <div className="mt-6">{table(t("promo.analytics.byBanner"), data.byBanner)}</div>
    </>
  );
}

export default adminPage(PromoAnalyticsPage);
