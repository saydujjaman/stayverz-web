/*
 * File: features/admin/components/live-dashboard.tsx — the redesigned admin dashboard (web Sprint 15, Figma Dec 2026).
 *
 * Why: the first screen staff see. It follows the new design:
 *   header        title, the period in words ("Last 30 days · 9 Nov – 8 Dec 2026 · All of Bangladesh"), the period
 *                 switch (7, 30, 90 days, custom dates), Export (CSV) and "Add new" (the shortcuts this person may use)
 *   six cards     gross booking value, bookings, commission, active listings, new users, cancellations; each with
 *                 the change against the period before (cancellations in percentage points, up is bad)
 *   GBV chart     gross booking value per month for 12 months, this month highlighted, with "this year so far",
 *                 "monthly average" and "best month"
 *   attention     the work queues for this person's role, oldest first, each with a detail line and a link
 *   recent        the six newest bookings with a readable status ("On hold · ID check", "Cancelled · guest")
 *   by type       stays and services among bookings made in the period
 *   who cancelled guest, host and Stayverz (policy override) among cancellations, and the cancellation rate
 * Every part the person's permissions do not allow is left out (the API sends null for it).
 * Data: services/stayverz/dashboard.ts (GET /v1/admin/dashboard?period=…). No actions here except the CSV export.
 */
import type { ReactNode } from "react";
import { AlertTriangle, BadgeCheck, CalendarCheck2, ChevronRight, CircleDollarSign, Clock, FileCheck2, House, LifeBuoy, Plus, Scale, ShieldAlert, Undo2, Users, Wallet, WalletCards, XCircle, Bot, ArrowLeftRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { DashboardExport } from "@/features/admin/components/dashboard-export";
import { Badge } from "@/components/admin/badge";
import { Delta, PageHeader, Panel, TextLink } from "@/components/admin/ui";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { DashboardBooking, DashboardData, Pair, QueueRow } from "@/services/stayverz/dashboard";

/** A shortcut for the "Add new" menu (the page passes the ones this person may use). */
export interface Shortcut {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** "Needs your attention": label, icon and how to word the detail line, per API queue. */
const QUEUE_META: Record<string, { label: MessageKey; icon: LucideIcon }> = {
  verifications: { label: "admin.dash.queue.verifications", icon: BadgeCheck },
  on_hold_24h: { label: "admin.dash.queue.on_hold_24h", icon: Clock },
  listing_reviews: { label: "admin.dash.queue.listing_reviews", icon: House },
  approvals: { label: "admin.dash.queue.approvals", icon: FileCheck2 },
  payouts_to_recommend: { label: "admin.dash.queue.payouts_to_recommend", icon: WalletCards },
  payouts_to_approve: { label: "admin.dash.queue.payouts_to_approve", icon: WalletCards },
  payouts_to_pay: { label: "admin.dash.queue.payouts_to_pay", icon: WalletCards },
  refunds_need_help: { label: "admin.dash.queue.refunds_need_help", icon: Undo2 },
  claims: { label: "admin.dash.queue.claims", icon: Scale },
  chargebacks: { label: "admin.dash.queue.chargebacks", icon: ArrowLeftRight },
  support_cases: { label: "admin.dash.queue.support_cases", icon: LifeBuoy },
  support_past_sla: { label: "admin.dash.queue.support_past_sla", icon: AlertTriangle },
  risk_flags: { label: "admin.dash.queue.risk_flags", icon: ShieldAlert },
  ai_orders: { label: "admin.dash.queue.ai_orders", icon: Bot },
};

/** Percent change from previous to value; null when there is nothing to compare with. */
function change(p: Pair): number | null {
  if (!p.previous) return null;
  return ((p.value - p.previous) / p.previous) * 100;
}

/** How long ago (or how long overdue): "19 h", "3 days", "2 h 40 m". */
function since(iso: string, now: number, t: I18n["t"]): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return t("admin.dash.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 && hours < 10 ? t("admin.dash.hoursMinutes", { h: hours, m: minutes % 60 }) : t("admin.dash.hours", { n: hours });
  return t("admin.dash.days", { n: Math.floor(hours / 24) });
}

export function LiveDashboardView({ data, i18n, shortcuts, params }: { data: DashboardData; i18n: I18n; shortcuts: Shortcut[]; params: { from?: string; to?: string } }) {
  const { t, format, language } = i18n;
  const now = Date.parse(data.generatedAt) || Date.now();
  const num = (n: number, digits = 0) => new Intl.NumberFormat(language.numberLocale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
  /** Taka in the Bangladeshi way: crore above 1 crore, lakh above 1 lakh, else the full amount. */
  const money = (n: number) => (n >= 10_000_000 ? t("admin.dash.crore", { n: num(n / 10_000_000, 2) }) : n >= 100_000 ? t("admin.dash.lakh", { n: num(n / 100_000, 1) }) : `৳${format.number(Math.round(n))}`);
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(language.dateLocale, { timeZone: "UTC", ...opts }).format(new Date(`${iso}T00:00:00Z`));
  const monthName = (ym: string, long = false) => day(`${ym}-01`, { month: long ? "long" : "short" });

  // the period in words: "Last 30 days · 9 Nov – 8 Dec 2026"
  const p = data.period;
  const range = `${day(p.from, { day: "numeric", month: "short" })} – ${day(p.to, { day: "numeric", month: "short", year: "numeric" })}`;
  const periodName = p.key === "custom" ? t("admin.dash.customPeriod") : t("admin.dash.lastDays", { n: p.days });
  const k = data.kpis;

  // ── the six cards ──
  const cards: { label: MessageKey; icon: LucideIcon; value: string; delta: ReactNode }[] = [];
  const pct = (pair: Pair) => {
    const c = change(pair);
    return c === null ? <span className="text-[12px] text-ink-subtle">{t("admin.dash.noCompare")}</span> : <Delta value={c} label={t("admin.dash.vsPrev")} />;
  };
  if (k.gbv) cards.push({ label: "admin.dash.gbv", icon: Wallet, value: money(k.gbv.value), delta: pct(k.gbv) });
  if (k.bookings) cards.push({ label: "admin.dash.bookings", icon: CalendarCheck2, value: format.number(k.bookings.value), delta: pct(k.bookings) });
  if (k.commission) cards.push({ label: "admin.dash.commission", icon: CircleDollarSign, value: money(k.commission.value), delta: pct(k.commission) });
  if (k.activeListings) cards.push({ label: "admin.dash.activeListings", icon: House, value: format.number(k.activeListings.value), delta: pct(k.activeListings) });
  if (k.newUsers) cards.push({ label: "admin.dash.newUsers", icon: Users, value: format.number(k.newUsers.value), delta: pct(k.newUsers) });
  if (k.cancellations) {
    const diff = k.cancellations.rate - k.cancellations.previousRate;
    cards.push({
      label: "admin.dash.cancellations",
      icon: XCircle,
      value: `${num(k.cancellations.rate, 1)}%`,
      // percentage points; more cancellations is bad, so up is red
      delta: (
        <span className="inline-flex items-center gap-1.5 text-[12px] leading-4">
          <span className={cn("rounded-full px-1.5 py-0.5 font-semibold tabular-nums", diff > 0 ? "bg-danger-tint text-danger" : "bg-success-tint text-success")}>
            {diff > 0 ? "↑" : diff < 0 ? "↓" : ""} {t("admin.dash.points", { n: num(Math.abs(diff), 1) })}
          </span>
          <span className="text-ink-subtle">{t("admin.dash.vsPrev")}</span>
        </span>
      ),
    });
  }

  // ── attention: queues with work, oldest first ──
  const queues = data.queues
    .filter((q) => q.count > 0 && QUEUE_META[q.key])
    .sort((a, b) => (a.detail?.oldestAt && b.detail?.oldestAt ? Date.parse(a.detail.oldestAt) - Date.parse(b.detail.oldestAt) : a.detail?.oldestAt ? -1 : b.detail?.oldestAt ? 1 : 0));
  const detailLine = (q: QueueRow): string => {
    const d = q.detail;
    switch (q.key) {
      case "verifications":
        return d?.oldestAt ? t("admin.dash.detail.oldestWaiting", { time: since(d.oldestAt, now, t) }) + (d.kind ? ` · ${d.kind.toUpperCase()}` : "") : "";
      case "on_hold_24h":
        return t("admin.dash.detail.onHold");
      case "payouts_to_approve":
      case "payouts_to_pay":
      case "payouts_to_recommend":
        return d?.amount ? t("admin.dash.detail.waitingForYou", { amount: `৳${format.number(Math.round(d.amount))}` }) : "";
      case "claims":
        return d?.large ? t("admin.dash.detail.largeClaims", { n: format.number(d.large) }) : "";
      case "support_past_sla":
        return d?.oldestAt ? t("admin.dash.detail.overSla", { time: since(d.oldestAt, now, t) }) : "";
      default:
        return d?.oldestAt ? t("admin.dash.detail.oldestWaiting", { time: since(d.oldestAt, now, t) }) : "";
    }
  };

  // ── the chart ──
  const months = data.gbvMonthly ?? [];
  const current = months.at(-1);
  const previous = months.at(-2);
  const max = Math.max(...months.map((m) => m.gbv), 1);
  const thisYear = current ? months.filter((m) => m.month.slice(0, 4) === current.month.slice(0, 4)).reduce((s, m) => s + m.gbv, 0) : 0;
  const average = months.length ? months.reduce((s, m) => s + m.gbv, 0) / months.length : 0;
  const best = months.reduce<(typeof months)[number] | null>((b, m) => (!b || m.gbv > b.gbv ? m : b), null);
  const monthChange = current && previous ? change({ value: current.gbv, previous: previous.gbv }) : null;
  const lakh = (n: number) => num(n / 100_000, 0);

  // ── bars for "by type" and "who cancelled" ──
  const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  const Bar = ({ label, value, whole, tone }: { label: string; value: number; whole: number; tone: string }) => (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between text-small">
        <span className="text-ink">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{share(value, whole)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={`${label}: ${share(value, whole)}%`}>
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${share(value, whole)}%` }} />
      </div>
    </div>
  );
  const typeTotal = data.byType ? data.byType.stays + data.byType.services : 0;
  const cancelTotal = data.cancelledBy ? data.cancelledBy.guest + data.cancelledBy.host + data.cancelledBy.stayverz : 0;

  // ── the readable booking status ──
  const statusBadge = (b: DashboardBooking) => {
    const role = b.cancelledByRole === "staff" || b.cancelledByRole === "system" ? "stayverz" : b.cancelledByRole ?? "";
    const map: Record<string, { label: string; tone: "success" | "warning" | "primary" | "danger" | "neutral" | "teal" }> = {
      confirmed: { label: t("admin.dash.status.confirmed"), tone: "success" },
      in_progress: { label: t("admin.dash.status.staying"), tone: "teal" },
      completed: { label: t("admin.dash.status.completed"), tone: "neutral" },
      review_closed: { label: t("admin.dash.status.completed"), tone: "neutral" },
      on_hold_verification: { label: t("admin.dash.status.onHold"), tone: "warning" },
      pending_payment: { label: t("admin.dash.status.awaitingPayment"), tone: "primary" },
      requested: { label: t("admin.dash.status.awaitingHost"), tone: "primary" },
      cancelled: { label: role ? t("admin.dash.status.cancelledBy", { who: t(`admin.dash.who.${role}` as MessageKey) }) : t("admin.dash.status.cancelled"), tone: "danger" },
      declined: { label: t("admin.dash.status.declined"), tone: "neutral" },
      expired: { label: t("admin.dash.status.expired"), tone: "neutral" },
      no_show: { label: t("admin.dash.status.noShow"), tone: "danger" },
    };
    const s = map[b.status] ?? { label: b.status, tone: "neutral" as const };
    return <Badge tone={s.tone}>{s.label}</Badge>;
  };
  const dates = (b: DashboardBooking) => {
    const sameMonth = b.checkIn.slice(0, 7) === b.checkOut.slice(0, 7);
    return sameMonth ? `${day(b.checkIn, { day: "numeric" })}–${day(b.checkOut, { day: "numeric", month: "short" })}` : `${day(b.checkIn, { day: "numeric", month: "short" })} – ${day(b.checkOut, { day: "numeric", month: "short" })}`;
  };

  // the period switch: links keep the page server-rendered
  const periodLink = (key: string) => `/admin/dashboard?period=${key}`;

  return (
    <>
      <PageHeader
        title={t("admin.nav.dashboard")}
        description={`${periodName} · ${range} · ${t("admin.dash.allBangladesh")}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* the period switch */}
            <nav aria-label={t("admin.dash.period")} className="flex items-center gap-0.5 rounded-control bg-surface-subtle p-1">
              {(["7d", "30d", "90d"] as const).map((key) => (
                <Link key={key} href={periodLink(key)} aria-current={p.key === key ? "page" : undefined} className={cn("rounded-sm px-3 py-1 text-small", p.key === key ? "bg-surface font-semibold text-ink shadow-card" : "text-ink-secondary hover:text-ink")}>
                  {t("admin.dash.days", { n: Number.parseInt(key, 10) })}
                </Link>
              ))}
              {/* custom dates: a small form that reloads the page with them */}
              <details className="relative">
                <summary className={cn("cursor-pointer list-none rounded-sm px-3 py-1 text-small", p.key === "custom" ? "bg-surface font-semibold text-ink shadow-card" : "text-ink-secondary hover:text-ink")}>{t("admin.dash.custom")}</summary>
                <form method="get" action="/admin/dashboard" className="absolute right-0 z-20 mt-2 grid w-64 gap-2 rounded-card border border-border bg-surface p-3 shadow-card">
                  <input type="hidden" name="period" value="custom" />
                  <label className="grid gap-1 text-caption font-semibold text-ink">{t("admin.dash.from")}<input type="date" name="from" required max={data.today} defaultValue={params.from ?? p.from} className="h-9 rounded-control border border-border px-2 text-small font-normal" /></label>
                  <label className="grid gap-1 text-caption font-semibold text-ink">{t("admin.dash.to")}<input type="date" name="to" required max={data.today} defaultValue={params.to ?? p.to} className="h-9 rounded-control border border-border px-2 text-small font-normal" /></label>
                  <button type="submit" className="h-9 rounded-control bg-primary text-small font-semibold text-white hover:bg-primary-strong">{t("admin.dash.apply")}</button>
                </form>
              </details>
            </nav>
            <DashboardExport data={data} />
            {shortcuts.length ? (
              <details className="relative">
                <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-control bg-primary px-3.5 text-small font-semibold text-white hover:bg-primary-strong">
                  <Plus className="size-4" aria-hidden="true" />
                  {t("admin.dash.addNew")}
                </summary>
                <ul className="absolute right-0 z-20 mt-2 grid w-60 gap-0.5 rounded-card border border-border bg-surface p-1.5 shadow-card">
                  {shortcuts.map((s) => (
                    <li key={s.href}>
                      <Link href={s.href} className="flex items-center gap-2.5 rounded-control px-2.5 py-2 text-small text-ink hover:bg-surface-subtle">
                        <s.icon className="size-4 text-ink-subtle" aria-hidden="true" />
                        {s.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        }
      />

      {/* the six cards */}
      {cards.length ? (
        <section className="mb-5 grid grid-cols-2 gap-3 tablet:grid-cols-3 wide:grid-cols-6">
          {cards.map((c) => (
            <div key={c.label} className="grid gap-2 rounded-card border border-border/80 bg-surface p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-small text-ink-secondary">{t(c.label)}</span>
                <span className="grid size-7 shrink-0 place-items-center rounded-control bg-surface-subtle text-ink-subtle"><c.icon className="size-4" aria-hidden="true" /></span>
              </div>
              <span className="text-h2 font-bold tabular-nums text-ink">{c.value}</span>
              {c.delta}
            </div>
          ))}
        </section>
      ) : null}

      <div className="mb-5 grid gap-5 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* gross booking value per month */}
        {data.gbvMonthly && current ? (
          <Panel title={t("admin.dash.gbvTitle")} actions={<span className="text-caption text-ink-subtle">{t("admin.dash.gbvScale")}</span>}>
            <div className="grid gap-5">
              <div>
                <p className="text-caption text-ink-subtle">{t("admin.dash.soFar", { month: monthName(current.month, true) })}</p>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-h2 font-bold tabular-nums text-ink">{money(current.gbv)}</span>
                  {monthChange !== null && previous ? <Delta value={monthChange} label={t("admin.dash.vsMonth", { month: monthName(previous.month) })} /> : null}
                </p>
              </div>
              {/* the bars: this month in the brand colour with stripes (still filling up) */}
              <div className="grid h-56 grid-cols-12 items-end gap-2" role="img" aria-label={t("admin.dash.gbvTitle")}>
                {months.map((m, i) => {
                  const last = i === months.length - 1;
                  return (
                    <div key={m.month} className="flex h-full flex-col items-center justify-end gap-1.5">
                      <span className={cn("text-[11px] tabular-nums", last ? "font-semibold text-ink" : "text-ink-subtle")}>{lakh(m.gbv)}</span>
                      <div
                        className={cn("w-full rounded-t-md", last ? "bg-primary" : "bg-surface-subtle")}
                        style={{ height: `${Math.max(2, (m.gbv / max) * 100)}%`, ...(last ? { backgroundImage: "repeating-linear-gradient(135deg, rgba(255,255,255,.18) 0 4px, transparent 4px 8px)" } : {}) }}
                        title={`${monthName(m.month, true)}: ${money(m.gbv)} · ${format.number(m.bookings)}`}
                      />
                      <span className={cn("text-[11px]", last ? "font-semibold text-ink" : "text-ink-subtle")}>{monthName(m.month)}</span>
                    </div>
                  );
                })}
              </div>
              <dl className="grid grid-cols-3 divide-x divide-border border-t border-border pt-4">
                <div className="pr-4"><dt className="text-caption text-ink-subtle">{t("admin.dash.thisYear")}</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{money(thisYear)}</dd></div>
                <div className="px-4"><dt className="text-caption text-ink-subtle">{t("admin.dash.monthlyAverage")}</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{money(average)}</dd></div>
                <div className="pl-4"><dt className="text-caption text-ink-subtle">{t("admin.dash.bestMonth")}</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{best ? `${monthName(best.month)} · ${money(best.gbv)}` : "—"}</dd></div>
              </dl>
              <p className="text-caption text-ink-subtle">{t("admin.dash.gbvNote")}</p>
            </div>
          </Panel>
        ) : <div />}

        {/* needs your attention */}
        <Panel title={t("admin.dash.attention")} description={t("admin.dash.attentionHelp")}>
          {queues.length ? (
            <ul className="grid gap-2.5">
              {queues.map((q) => {
                const meta = QUEUE_META[q.key];
                const line = detailLine(q);
                return (
                  <li key={q.key}>
                    <Link href={q.path || "/admin/dashboard"} className="flex items-center gap-3 rounded-tile border border-border/80 px-3.5 py-3 hover:bg-surface-subtle/60">
                      <span className="grid size-8 shrink-0 place-items-center rounded-control bg-surface-subtle text-ink-secondary"><meta.icon className="size-4" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-small font-semibold text-ink">{t(meta.label)}</span>
                        {line ? <span className="block truncate text-caption text-ink-subtle">{line}</span> : null}
                      </span>
                      <span className="text-body font-bold tabular-nums text-ink">{format.number(q.count)}</span>
                      <ChevronRight className="size-4 text-ink-subtle" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-tile bg-success-tint px-3.5 py-3 text-small text-success">{t("admin.dash.allClear")}</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* the newest bookings */}
        {data.recent ? (
          <Panel title={t("admin.dash.recent")} actions={<TextLink href="/admin/reservations">{t("admin.dash.allBookings")}</TextLink>} flush>
            {data.recent.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-small">
                  <thead>
                    <tr className="border-b border-border text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle">
                      <th className="px-5 py-2.5">{t("admin.dash.col.guest")}</th>
                      <th className="px-3 py-2.5">{t("admin.dash.col.listing")}</th>
                      <th className="px-3 py-2.5">{t("admin.dash.col.dates")}</th>
                      <th className="px-3 py-2.5 text-right">{t("admin.dash.col.amount")}</th>
                      <th className="px-5 py-2.5">{t("admin.dash.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((b) => (
                      <tr key={b.id} className="border-b border-border/70 last:border-0">
                        <td className="px-5 py-3"><span className="block font-semibold text-ink">{b.guestName}</span><span className="text-caption text-ink-subtle">{b.code}</span></td>
                        <td className="max-w-[220px] truncate px-3 py-3 text-ink-secondary" title={b.listingTitle}>{b.listingTitle}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-ink-secondary">{dates(b)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-ink">৳{format.number(Math.round(b.total))}</td>
                        <td className="px-5 py-3">{statusBadge(b)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.dash.noBookings")}</p>
            )}
          </Panel>
        ) : <div />}

        {/* bookings by type, and who cancelled */}
        {data.byType && data.cancelledBy && k.cancellations && k.bookings ? (
          <Panel title={t("admin.dash.byType")}>
            <div className="grid gap-4">
              <Bar label={t("admin.dash.stays")} value={data.byType.stays} whole={typeTotal} tone="bg-primary" />
              <Bar label={t("admin.dash.services")} value={data.byType.services} whole={typeTotal} tone="bg-ink" />
              <h3 className="mt-3 text-h3">{t("admin.dash.whoCancelled")}</h3>
              <Bar label={t("admin.dash.who.guest")} value={data.cancelledBy.guest} whole={cancelTotal} tone="bg-primary" />
              <Bar label={t("admin.dash.who.host")} value={data.cancelledBy.host} whole={cancelTotal} tone="bg-ink" />
              <Bar label={t("admin.dash.who.stayverzLong")} value={data.cancelledBy.stayverz} whole={cancelTotal} tone="bg-ink-disabled" />
              <div className="flex items-center justify-between rounded-tile bg-surface-subtle px-3.5 py-3">
                <span className="text-small text-ink-secondary">{t("admin.dash.cancelledOf", { n: format.number(k.cancellations.count), total: format.number(k.bookings.value) })}</span>
                <span className="text-h3 font-bold tabular-nums text-ink">{num(k.cancellations.rate, 1)}%</span>
              </div>
            </div>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
