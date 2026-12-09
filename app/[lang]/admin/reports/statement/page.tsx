import type { Metadata } from "next";
import { DetailList, NoAccess, PageHeader, Panel } from "@/components/admin/ui";
import { controlClasses } from "@/components/ui/field";
import { hasPermission } from "@/config/admin-permissions";
import { ExportMenu } from "@/features/admin/components/export-menu";
import { PrintButton } from "@/features/admin/components/print-button";
import { adminApi, isMockData } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.hostStatement") };
}

/** A host's statement for a period, from the ledger. Printable to PDF from the browser. */
async function StatementPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("reports.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const query = readListQuery(params);
  const hostId = typeof params.host === "string" ? params.host : "";
  const api = adminApi();
  const [{ t, format }, hosts] = await Promise.all([getI18n(), api.users.list({ page: 1, pageSize: 200, role: "host", sort: "name", dir: "asc" })]);
  const host = hosts.items.find((item) => item.id === hostId);
  const ledger = host ? await api.finance.transactions({ page: 1, pageSize: 500, hostId: host.id, from: query.from, to: query.to, sort: "createdAt", dir: "asc" }) : null;
  const sum = (types: string[]) => (ledger?.items ?? []).filter((item) => types.includes(item.type) && item.status === "succeeded").reduce((total, item) => total + item.amount, 0);
  const commission = (ledger?.items ?? []).filter((item) => item.status === "succeeded").reduce((total, item) => total + item.commission, 0);
  return (
    <>
      <PageHeader back={{ href: "/admin/reports", label: t("admin.nav.reports") }} title={t("admin.ops.hostStatement")} description={t("admin.ops.statementHelp")} actions={
          host ? (
            <div className="flex flex-wrap gap-2">
              {hasPermission(staff.permissions, "reports.export") ? <ExportMenu resource="host_statement" backendExports={!isMockData()} /> : null}
              <PrintButton />
            </div>
          ) : null
        }
      />
      <form className="mb-4 flex flex-wrap items-end gap-3 rounded-card border border-border/80 bg-surface shadow-card p-4 print:hidden" method="get">
        <label className="flex min-w-[220px] flex-col gap-1 text-small font-semibold text-ink">
          {t("admin.common.host")}
          <select name="host" defaultValue={hostId} className={controlClasses(false)}>
            <option value="">{t("admin.ops.choose")}</option>
            {hosts.items.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-small font-semibold text-ink">
          {t("admin.filters.from")}
          <input type="date" name="from" defaultValue={query.from ?? ""} className={controlClasses(false)} />
        </label>
        <label className="flex flex-col gap-1 text-small font-semibold text-ink">
          {t("admin.filters.to")}
          <input type="date" name="to" defaultValue={query.to ?? ""} className={controlClasses(false)} />
        </label>
        <button type="submit" className="h-10 rounded-control bg-ink px-4 text-small font-semibold text-white">{t("admin.ops.showStatement")}</button>
      </form>
      {host && ledger ? (
        <div className="flex flex-col gap-4">
          <Panel title={`${host.name} · ${query.from ?? t("admin.ops.start")} – ${query.to ?? t("admin.ops.today")}`}>
            <DetailList
              columns={3}
              items={[
                { label: t("admin.transactionType.booking_payment"), value: format.money(sum(["booking_payment"])) },
                { label: t("admin.ops.commissionTotal"), value: format.money(commission) },
                { label: t("admin.transactionType.refund"), value: format.money(sum(["refund"])) },
                { label: t("admin.transactionType.payout"), value: format.money(sum(["payout"])) },
                { label: t("admin.transactionType.claim_payout"), value: format.money(sum(["claim_payout"])) },
                { label: t("admin.transactionType.adjustment"), value: format.money(sum(["adjustment"])) },
              ]}
            />
          </Panel>
          <Panel title={t("admin.nav.transactions")} flush>
            {ledger.items.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[14px]">
                  <thead className="bg-surface-subtle text-small text-ink-subtle">
                    <tr>
                      <th className="px-4 py-2 font-semibold">{t("admin.common.date")}</th>
                      <th className="px-4 py-2 font-semibold">{t("admin.ops.code")}</th>
                      <th className="px-4 py-2 font-semibold">{t("admin.common.type")}</th>
                      <th className="px-4 py-2 text-right font-semibold">{t("admin.common.amount")}</th>
                      <th className="px-4 py-2 text-right font-semibold">{t("admin.ops.commissionTotal")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ledger.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2">{format.date(dayOf(item.createdAt), "dayMonth")}</td>
                        <td className="px-4 py-2">{item.reference}</td>
                        <td className="px-4 py-2">{t(`admin.transactionType.${item.type}`)}{item.status !== "succeeded" ? ` · ${t(`admin.status.${item.status}`)}` : ""}</td>
                        <td className="px-4 py-2 text-right">{format.money(item.amount)}</td>
                        <td className="px-4 py-2 text-right">{format.money(item.commission)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-6 text-small text-ink-subtle">{t("admin.table.emptyBody")}</p>
            )}
          </Panel>
          <p className="text-caption text-ink-subtle">{t("admin.ops.statementNote")}</p>
        </div>
      ) : null}
    </>
  );
}

export default adminPage(StatementPage);
