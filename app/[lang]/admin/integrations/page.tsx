/*
 * File: app/[lang]/admin/integrations/page.tsx — API integration (/admin/integrations), web Sprint 19, Figma A1.
 *
 * Why: every company Stayverz talks to (payments, SMS, AI, maps, ID checks) in one list, with its health, so a
 * super admin sees at once what works, what fails and which keys are due for replacing.
 *
 * What it shows (integrations.manage — super admins only):
 *   - header: Activity log, Add custom API, Add integration (the catalogue, A2)
 *   - a red banner when an integration is failing (A10 pattern)
 *   - four tiles: connected (live ones), needs attention (failing, keys due), calls today (success rate),
 *     not connected
 *   - tabs (?show=): All · Connected · Needs attention · Not connected · Paused; category filter (?category=)
 *   - a table: service (name, company), used for, environment, health (keys due in N days), last call, and
 *     Connect / Set up for ones not connected yet; a row opens its details (A7)
 *
 * Data: GET /v1/admin/integrations (services/stayverz/integrations.ts). Works with the live API only.
 */
import type { Metadata } from "next";
import { AlertTriangle, Plug, ShieldAlert, Signal, Unplug } from "lucide-react";
import { adminPage } from "@/components/admin/admin-page";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { MetricCard, NoAccess, PageHeader, Panel } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { AddIntegrationButton, ConnectButton, CustomApiButton } from "@/features/admin/components/integrations";
import { HEALTH_TONE } from "@/features/admin/integration-ui";
import { formatDateTime } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { userMessageFor } from "@/lib/api/errors";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { listIntegrations, type IntegrationList, type IntegrationRow } from "@/services/stayverz/integrations";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.apiIntegration") };
}


const SHOWS = ["", "connected", "attention", "not_connected", "paused"] as const;
type Show = (typeof SHOWS)[number];
const inTab = (show: Show, r: IntegrationRow) =>
  show === "connected" ? ["healthy", "failing", "key_expires_soon"].includes(r.health) : show === "attention" ? r.health === "failing" || r.health === "key_expires_soon" : show === "not_connected" ? r.health === "not_connected" || r.health === "setup" : show === "paused" ? r.health === "paused" : true;

async function IntegrationsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("integrations.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const show: Show = (SHOWS as readonly string[]).includes(String(params.show ?? "")) ? (String(params.show ?? "") as Show) : "";
  const category = typeof params.category === "string" ? params.category : "";
  const { t, format, language } = await getI18n();
  let data: IntegrationList;
  try {
    data = await listIntegrations();
  } catch (error) {
    return (
      <>
        <PageHeader title={t("admin.integrations.title")} description={t("admin.integrations.subtitle")} />
        <Panel><p role="alert" className="px-5 py-6 text-small text-danger">{userMessageFor(error, t)}</p></Panel>
      </>
    );
  }
  const s = data.summary;
  const rows = data.items.filter((r) => inTab(show, r) && (!category || r.category === category));
  const categories = [...new Set(data.items.map((r) => r.category))];
  const count = (tab: Show) => data.items.filter((r) => inTab(tab, r)).length;
  const failing = data.items.filter((r) => r.health === "failing");

  const columns: Column<IntegrationRow>[] = [
    {
      key: "service",
      header: t("admin.integrations.col.service"),
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-subtle text-caption font-bold text-ink-secondary">{r.name.slice(0, 2).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">{r.name}</span>
            <span className="block truncate text-caption text-ink-subtle">{t(`admin.integrations.cat.${r.category}`)}{r.vendor ? ` · ${r.vendor}` : ""}</span>
          </span>
        </span>
      ),
    },
    {
      key: "uses",
      header: t("admin.integrations.col.usedFor"),
      desktopOnly: true,
      cell: (r) => (r.uses.length ? <span className="text-small text-ink-secondary">{r.uses.map((u) => t(`admin.integrations.use.${u}` as MessageKey)).join(", ")}</span> : <span className="text-small text-ink-subtle">{t("admin.integrations.notSetUp")}</span>),
    },
    { key: "env", header: t("admin.integrations.col.environment"), cell: (r) => <Badge tone={r.environment === "live" ? "teal" : "neutral"}>{t(`admin.integrations.env.${r.environment}`)}</Badge> },
    {
      key: "health",
      header: t("admin.integrations.col.health"),
      cell: (r) => <Badge tone={HEALTH_TONE[r.health]}>{r.health === "key_expires_soon" && r.keyDueInDays !== null ? t("admin.integrations.keyDueIn", { n: Math.max(0, r.keyDueInDays) }) : t(`admin.integrations.health.${r.health}`)}</Badge>,
    },
    { key: "last", header: t("admin.integrations.col.lastCall"), desktopOnly: true, cell: (r) => <span className="whitespace-nowrap text-small text-ink-secondary">{r.lastCallAt ? formatDateTime(r.lastCallAt, language.dateLocale) : t("admin.integrations.never")}</span> },
    {
      key: "actions",
      header: "",
      control: true,
      align: "right",
      cell: (r) => (r.health === "not_connected" || r.health === "setup" ? <ConnectButton code={r.code} label={t(r.health === "setup" ? "admin.integrations.finishSetUp" : "admin.integrations.connectAction")} /> : null),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("admin.integrations.title")}
        description={t("admin.integrations.subtitle")}
        actions={
          <>
            <ButtonLink href="/admin/audit" variant="secondary" size="sm">{t("admin.integrations.activityLog")}</ButtonLink>
            <CustomApiButton label={t("admin.integrations.custom.title")} />
            <AddIntegrationButton label={t("admin.integrations.add")} />
          </>
        }
      />

      {failing.length ? (
        <p role="alert" className="mb-5 flex items-start gap-2 rounded-card border border-danger/20 bg-danger-tint px-4 py-3 text-small text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t("admin.integrations.failingBanner", { names: failing.map((r) => r.name).join(", ") })}</span>
        </p>
      ) : null}

      <section className="mb-5 grid grid-cols-2 gap-3 wide:grid-cols-4">
        <MetricCard label={t("admin.integrations.tile.connected")} value={format.number(s.connected)} icon={Plug} href="/admin/integrations?show=connected" note={t("admin.integrations.tile.liveNote", { n: format.number(s.live) })} />
        <MetricCard
          label={t("admin.integrations.tile.attention")}
          value={format.number(s.needsAttention)}
          icon={ShieldAlert}
          tone={s.failing ? "danger" : s.needsAttention ? "warning" : "neutral"}
          href="/admin/integrations?show=attention"
          note={t("admin.integrations.tile.attentionNote", { failing: format.number(s.failing), keys: format.number(s.keyExpiring) })}
        />
        <MetricCard label={t("admin.integrations.tile.calls")} value={format.number(s.callsToday)} icon={Signal} note={s.successRateToday !== null ? t("admin.integrations.tile.successNote", { pct: String(s.successRateToday) }) : t("admin.integrations.tile.noCalls")} />
        <MetricCard label={t("admin.integrations.tile.notConnected")} value={format.number(s.notConnected)} icon={Unplug} href="/admin/integrations?show=not_connected" />
      </section>

      <FilterTabs
        pathname="/admin/integrations"
        params={params}
        name="show"
        options={[
          { value: "", label: t("admin.common.all"), count: data.items.length },
          { value: "connected", label: t("admin.integrations.tab.connected"), count: count("connected") },
          { value: "attention", label: t("admin.integrations.tab.attention"), count: count("attention") },
          { value: "not_connected", label: t("admin.integrations.tab.notConnected"), count: count("not_connected") },
          { value: "paused", label: t("admin.integrations.tab.paused"), count: count("paused") },
        ]}
      />
      {categories.length > 1 ? (
        <FilterTabs pathname="/admin/integrations" params={params} name="category" options={[{ value: "", label: t("admin.integrations.allCategories") }, ...categories.map((c) => ({ value: c, label: t(`admin.integrations.cat.${c}`) }))]} />
      ) : null}
      <DataTable
        page={{ items: rows, total: rows.length, page: 1, pageSize: Math.max(rows.length, 1) }}
        columns={columns}
        rowKey={(r) => r.code}
        rowHref={(r) => `/admin/integrations/${r.code}`}
        pathname="/admin/integrations"
        params={params}
        emptyTitle={t("admin.integrations.empty")}
        emptyDescription={t("admin.integrations.emptyHelp")}
      />
    </>
  );
}

export default adminPage(IntegrationsPage);
