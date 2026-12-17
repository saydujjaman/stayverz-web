/*
 * File: app/[lang]/admin/integrations/[code]/page.tsx — one integration (/admin/integrations/:code), web Sprint 19,
 * Figma A7–A10.
 *
 * Why: everything about one company Stayverz talks to: is it working, what is it used for, its keys (always masked),
 * what it called and received, and the actions to test, pause, change, rotate keys or disconnect.
 *
 * What it shows (integrations.manage — super admins only):
 *   - header: name, category and "live since"; Test now, Pause / Resume, Edit settings (the connect dialog)
 *   - a red banner while it is failing, with the failed checks and what to do (A10); an amber one when keys are due
 *   - four tiles: calls today (success rate), average reply, last error, environment
 *   - tabs (?tab=): Overview (used for, checkout, daily limit, last test, recent calls, connection with the callback
 *     address) · Keys (masked keys for test and live, rotation, previous keys, disconnect) · Logs (calls made and
 *     updates received, filters, a side panel per call — A8) · Usage (calls per day, 14 days)
 *
 * Data: GET /v1/admin/integrations/:code and …/logs (services/stayverz/integrations.ts).
 */
import type { Metadata } from "next";
import { AlertTriangle, Clock3, KeyRound, Signal, Timer } from "lucide-react";
import Link from "next/link";
import { adminPage } from "@/components/admin/admin-page";
import { Badge } from "@/components/admin/badge";
import { FilterTabs, Pagination } from "@/components/admin/data-table";
import { DetailList, MetricCard, NoAccess, NotFoundPanel, PageHeader, Panel } from "@/components/admin/ui";
import { CallRow, CheckList, ConnectButton, CopyButton, DisconnectButton, PauseButton, RotateKeysButton, TestNowButton } from "@/features/admin/components/integrations";
import { HEALTH_TONE } from "@/features/admin/integration-ui";
import { dayOf, formatDateTime } from "@/lib/admin/format";
import type { SearchParams } from "@/lib/admin/page";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import { integrationDetail, integrationLogs, type IntegrationDetail, type MaskedKey } from "@/services/stayverz/integrations";

interface Props {
  params: Promise<{ code: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.apiIntegration") };
}

const TABS = ["overview", "keys", "logs", "usage"] as const;
type Tab = (typeof TABS)[number];

async function IntegrationPage({ params, searchParams }: Props) {
  const { allowed } = await staffWith("integrations.manage");
  if (!allowed) return <NoAccess />;
  const [{ code }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z][a-z0-9_]{1,29}$/.test(code)) return <NotFoundPanel />;
  const { t, format, language } = await getI18n();
  let d: IntegrationDetail;
  try {
    d = await integrationDetail(code);
  } catch (error) {
    if (isApiError(error) && error.status === 404) return <NotFoundPanel />;
    return <Panel><p role="alert" className="px-5 py-6 text-small text-danger">{userMessageFor(error, t)}</p></Panel>;
  }
  const tab: Tab = (TABS as readonly string[]).includes(String(query.tab ?? "")) ? (String(query.tab) as Tab) : "overview";
  const pathname = `/admin/integrations/${code}`;
  const when = (iso: string) => formatDateTime(iso, language.dateLocale);
  const statusLabel = (s: number | null, ok: boolean) => (s !== null ? `${s}${ok ? " OK" : ""}` : t("admin.integrations.logs.noAnswer"));
  const failedChecks = d.lastTest && !d.lastTest.ok ? d.lastTest.checks.filter((c) => c.status === "failed") : [];

  // the Logs tab loads its page only when open
  const page = Math.max(1, Number(query.page) || 1);
  const ok = query.ok === "true" || query.ok === "false" ? query.ok : undefined;
  const direction = query.direction === "in" || query.direction === "out" ? query.direction : undefined;
  const logs = tab === "logs" ? await integrationLogs(code, { page, pageSize: 20, ok, direction }) : null;

  const keyRows = (keys: MaskedKey[]) => (
    <ul className="divide-y divide-border">
      {keys.map((k) => (
        <li key={k.key} className="flex items-center justify-between gap-3 py-2.5 text-small">
          <span className="text-ink-secondary">{k.label}</span>
          <span className="font-mono text-ink">{k.set ? (k.secret ? k.hint : k.value) : <span className="font-sans text-ink-subtle">{t("admin.integrations.keyNotSet")}</span>}</span>
        </li>
      ))}
    </ul>
  );
  const maxCalls = Math.max(1, ...d.usage.map((u) => u.calls));

  return (
    <>
      <PageHeader
        back={{ href: "/admin/integrations", label: t("admin.integrations.title") }}
        eyebrow={`${t(`admin.integrations.cat.${d.category}`)}${d.vendor ? ` · ${d.vendor}` : ""}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {d.name}
            <Badge tone={HEALTH_TONE[d.health]}>{d.health === "key_expires_soon" && d.keyDueInDays !== null ? t("admin.integrations.keyDueIn", { n: Math.max(0, d.keyDueInDays) }) : t(`admin.integrations.health.${d.health}`)}</Badge>
          </span>
        }
        description={d.liveSince ? t("admin.integrations.liveSince", { date: format.date(dayOf(d.liveSince), "dayMonthYear") }) : t(`admin.integrations.envNote.${d.environment}`)}
        actions={
          <>
            {d.connected ? <TestNowButton code={code} /> : null}
            {d.connected && d.status !== "setup" ? <PauseButton code={code} paused={d.status === "paused"} /> : null}
            <ConnectButton code={code} label={t(d.connected ? "admin.integrations.editSettings" : "admin.integrations.connectAction")} variant={d.connected ? "secondary" : "primary"} />
          </>
        }
      />

      {d.health === "failing" ? (
        <div role="alert" className="mb-5 rounded-card border border-danger/20 bg-danger-tint px-4 py-3 text-small text-danger">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" aria-hidden="true" />{t("admin.integrations.failing.title", { name: d.name })}</p>
          {failedChecks.length ? (
            <ul className="mt-2 grid gap-1">
              {failedChecks.map((c) => <li key={c.name}>{t(`admin.integrations.check.${c.name}`)}: {c.detail}{c.fix ? ` — ${c.fix}` : ""}</li>)}
            </ul>
          ) : (
            <p className="mt-1">{t("admin.integrations.failing.calls")}</p>
          )}
          <p className="mt-2 text-ink-secondary">{t("admin.integrations.failing.next")}</p>
        </div>
      ) : null}
      {d.health === "key_expires_soon" ? (
        <p className="mb-5 flex items-center gap-2 rounded-card border border-warning/20 bg-warning-tint px-4 py-3 text-small text-warning">
          <KeyRound className="size-4 shrink-0" aria-hidden="true" />
          {t("admin.integrations.keysDueBanner", { n: Math.max(0, d.keyDueInDays ?? 0) })}
        </p>
      ) : null}

      <section className="mb-5 grid grid-cols-2 gap-3 wide:grid-cols-4">
        <MetricCard label={t("admin.integrations.tile.calls")} value={format.number(d.figures.callsToday)} icon={Signal} note={d.figures.successRateToday !== null ? t("admin.integrations.tile.successNote", { pct: String(d.figures.successRateToday) }) : t("admin.integrations.tile.noCalls")} />
        <MetricCard label={t("admin.integrations.tile.averageReply")} value={d.figures.averageReplyMs !== null ? `${format.number(d.figures.averageReplyMs)} ms` : "—"} icon={Timer} note={t("admin.integrations.tile.last24h")} />
        <MetricCard label={t("admin.integrations.tile.lastError")} value={d.figures.lastError ? when(d.figures.lastError.at) : t("admin.integrations.none")} icon={Clock3} tone={d.figures.lastError ? "warning" : "neutral"} note={d.figures.lastError?.error ?? undefined} />
        <MetricCard label={t("admin.integrations.environment")} value={t(`admin.integrations.env.${d.environment}`)} icon={KeyRound} note={t(`admin.integrations.status.${d.status}`)} />
      </section>

      <FilterTabs
        pathname={pathname}
        params={{ tab: query.tab }}
        name="tab"
        options={[
          { value: "", label: t("admin.integrations.tab.overview") },
          { value: "keys", label: t("admin.integrations.tab.keys") },
          { value: "logs", label: t("admin.integrations.tab.logs") },
          { value: "usage", label: t("admin.integrations.tab.usage") },
        ]}
      />

      {tab === "overview" ? (
        <div className="grid gap-5 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="grid gap-5">
            <Panel title={t("admin.integrations.usedFor")}>
              <div className="px-5 pb-5 pt-3">
                {d.uses.length ? (
                  <ul className="grid gap-2 text-small">
                    {d.uses.map((u) => <li key={u} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />{t(`admin.integrations.use.${u}` as MessageKey)}</li>)}
                  </ul>
                ) : (
                  <p className="text-small text-ink-subtle">{t("admin.integrations.notSetUp")}</p>
                )}
                {d.checkout ? <p className="mt-3 text-small text-ink-secondary">{t(d.showAtCheckout ? "admin.integrations.atCheckout" : "admin.integrations.notAtCheckout")}</p> : null}
                {d.dailyLimitPaisa ? <p className="mt-1 text-small text-ink-secondary">{t("admin.integrations.dailyLimitIs", { amount: format.money(d.dailyLimitPaisa / 100) })}</p> : null}
                {!d.inUse && !d.custom ? <p className="mt-3 text-caption text-ink-subtle">{t("admin.integrations.notYetUsed")}</p> : null}
              </div>
            </Panel>
            {d.lastTest ? (
              <Panel title={t("admin.integrations.lastTest", { when: when(d.lastTest.at) })}>
                <div className="px-5 pb-5 pt-3"><CheckList result={d.lastTest} /></div>
              </Panel>
            ) : null}
            <Panel title={t("admin.integrations.recentCalls")} actions={<Link href={`${pathname}?tab=logs`} className="text-small font-medium text-primary-strong hover:underline">{t("admin.integrations.seeAllLogs")}</Link>} flush>
              {d.recentCalls.length ? (
                <ul className="divide-y divide-border">
                  {d.recentCalls.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 px-5 py-2.5 text-small">
                      <span className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">{c.method}</span>
                      <span className="min-w-0 flex-1 truncate font-mono text-caption">{c.path}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", c.ok ? "bg-success-tint text-success" : "bg-danger-tint text-danger")}>{statusLabel(c.status, c.ok)}</span>
                      <span className="whitespace-nowrap text-caption text-ink-subtle">{when(c.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.integrations.noCallsYet")}</p>
              )}
            </Panel>
          </div>
          <Panel title={t("admin.integrations.connection")}>
            <div className="grid gap-4 px-5 pb-5 pt-3">
              <DetailList
                columns={1}
                items={[
                  { label: t("admin.integrations.environment"), value: t(`admin.integrations.env.${d.environment}`) },
                  { label: t("admin.integrations.baseUrl"), value: <span className="break-all font-mono text-caption">{d.baseUrl[d.environment] || "—"}</span> },
                  ...(d.custom && d.auth ? [{ label: t("admin.integrations.custom.signIn"), value: t(`admin.integrations.custom.method_${d.auth.method}`) }] : []),
                  ...(d.connectedAt ? [{ label: t("admin.integrations.connectedOn"), value: format.date(dayOf(d.connectedAt), "dayMonthYear") }] : []),
                ]}
              />
              {d.callbackUrl ? (
                <div className="grid gap-1">
                  <span className="text-small text-ink-subtle">{t("admin.integrations.callbackUrl")}</span>
                  <span className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface-subtle px-3 py-2 font-mono text-caption text-ink-secondary">
                    <span className="truncate">{d.callbackUrl}</span>
                    <CopyButton text={d.callbackUrl} />
                  </span>
                </div>
              ) : null}
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === "keys" ? (
        <div className="grid gap-5 wide:grid-cols-2">
          <Panel title={t("admin.integrations.keysFor", { env: t(`admin.integrations.env.${d.environment}`) })} actions={d.connected && d.keys[d.environment].some((k) => k.set) ? <RotateKeysButton code={code} name={d.name} keys={d.keys[d.environment]} /> : null}>
            <div className="px-5 pb-5 pt-2">
              {keyRows(d.keys[d.environment])}
              <p className="mt-3 text-caption text-ink-subtle">
                {d.keysRotatedAt ? t("admin.integrations.lastRotated", { date: format.date(dayOf(d.keysRotatedAt), "dayMonthYear") }) : t("admin.integrations.neverRotated")}{" "}
                {d.keyDueInDays !== null ? t("admin.integrations.rotateRule", { n: Math.max(0, d.keyDueInDays) }) : ""}
              </p>
              {d.previousKeysUntil ? <p className="mt-1 text-caption text-ink-subtle">{t("admin.integrations.previousKeys", { when: when(d.previousKeysUntil) })}</p> : null}
            </div>
          </Panel>
          <Panel title={t("admin.integrations.keysFor", { env: t(`admin.integrations.env.${d.environment === "live" ? "test" : "live"}`) })}>
            <div className="px-5 pb-5 pt-2">{keyRows(d.keys[d.environment === "live" ? "test" : "live"])}</div>
          </Panel>
          {d.connected ? (
            <Panel title={t("admin.integrations.disconnect.title", { name: d.name })}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-5 pt-2">
                <p className="text-small text-ink-subtle">{t("admin.integrations.disconnect.short", { name: d.name })}</p>
                <DisconnectButton code={code} name={d.name} inUse={d.inUse} />
              </div>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {tab === "logs" && logs ? (
        <>
          <div className="flex flex-wrap gap-3">
            <FilterTabs pathname={pathname} params={query} name="ok" options={[{ value: "", label: t("admin.integrations.logs.allResults") }, { value: "false", label: t("admin.integrations.logs.failed") }, { value: "true", label: t("admin.integrations.logs.succeeded") }]} />
            <FilterTabs pathname={pathname} params={query} name="direction" options={[{ value: "", label: t("admin.integrations.logs.bothWays") }, { value: "out", label: t("admin.integrations.logs.sent") }, { value: "in", label: t("admin.integrations.logs.received") }]} />
          </div>
          <div className="overflow-hidden rounded-card border border-border/80 bg-surface shadow-card">
            {logs.items.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-caption text-ink-subtle">
                      <th className="px-4 py-2.5 font-medium">{t("admin.integrations.logs.when")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.integrations.logs.request")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.integrations.logs.status")}</th>
                      <th className="px-4 py-2.5 text-right font-medium">{t("admin.integrations.logs.reply")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("admin.integrations.logs.way")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.items.map((c) => <CallRow key={c.id} code={code} call={c} when={when(c.at)} statusLabel={statusLabel(c.status, c.ok)} />)}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-8 text-center text-small text-ink-subtle">{t("admin.integrations.noCallsYet")}</p>
            )}
            <Pagination page={logs} pathname={pathname} params={query} />
          </div>
          <p className="mt-3 text-caption text-ink-subtle">{t("admin.integrations.logs.kept")}</p>
        </>
      ) : null}

      {tab === "usage" ? (
        <Panel title={t("admin.integrations.usageTitle")}>
          <div className="px-5 pb-5 pt-3">
            {d.usage.length ? (
              <ul className="grid gap-2">
                {d.usage.map((u) => (
                  <li key={u.day} className="grid grid-cols-[96px_1fr_88px] items-center gap-3 text-small">
                    <span className="text-ink-secondary">{format.date(dayOf(u.day), "dayMonthYear")}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (u.calls / maxCalls) * 100)}%` }} />
                    </span>
                    <span className="text-right tabular-nums text-ink">{t("admin.integrations.usageRow", { calls: format.number(u.calls), failed: format.number(u.failed) })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-ink-subtle">{t("admin.integrations.noCallsYet")}</p>
            )}
            <p className="mt-3 text-caption text-ink-subtle">{t("admin.integrations.usageNote")}</p>
          </div>
        </Panel>
      ) : null}
    </>
  );
}

export default adminPage(IntegrationPage);
