/*
 * File: app/[lang]/admin/dashboard/page.tsx — the admin dashboard (/admin/dashboard).
 *
 * Why: the first screen staff see: headline figures, what needs attention, booking mix, platform health and
 * the newest bookings — each part only for staff whose permissions allow it.
 *
 * Data: with the Stayverz API (config/live-areas.ts → adminDashboard) one call, GET /v1/admin/dashboard,
 * fills the page (services/stayverz/admin.ts): money is this month's, in taka; "Needs attention" lists the
 * API's work queues; a "Today" strip shows arrivals, departures and guests staying. With sample data the
 * older overview, operations summary and reservation list are used.
 * Web Sprint 15: with the live API the page is the redesigned dashboard (Figma, Dec 2026):
 * features/admin/components/live-dashboard.tsx, for ?period=7d|30d|90d|custom&from=&to= (default the last 30 days).
 */
import { AlertTriangle, ArrowLeftRight, ArrowRight, BadgePercent, Bot, CalendarCheck2, CalendarPlus, CheckCheck, FilePlus2, Gift, Handshake, House, LifeBuoy, PauseCircle, Scale, ShieldAlert, Undo2, UserPlus, Users, Wallet, WalletCards, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { Avatar } from "@/components/admin/avatar";
import { Delta, EmptyState, NoAccess, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { ROLE_LABEL } from "@/config/roles";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { adminApi, adminOpsApi, isLiveArea } from "@/lib/api/admin";
import { actorOf, staffWith } from "@/lib/auth/admin";
import { dayOf, todayInDhaka } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import { addMonths, monthOf } from "@/lib/dates/iso-date";
import { monthChange } from "@/lib/admin/month-change";
import type { LiveDashboard, ReservationStatus } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";
import { LiveDashboardView, type Shortcut } from "@/features/admin/components/live-dashboard";
import type { ListPageProps } from "@/lib/admin/page";
import { dashboard as dashboardData, PERIODS, type PeriodKey } from "@/services/stayverz/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.dashboard") };
}

const SHORTCUTS: { href: string; label: MessageKey; icon: typeof House; permission: AdminPermission }[] = [
  { href: "/admin/reservations/new", label: "admin.booking.bookForGuest", icon: CalendarPlus, permission: "reservations.create" },
  { href: "/admin/listings?status=pending", label: "admin.overview.reviewListings", icon: House, permission: "listings.moderate" },
  { href: "/admin/users/new?role=host", label: "admin.overview.createHost", icon: UserPlus, permission: "users.manage" },
  { href: "/admin/finance/payouts?status=pending", label: "admin.overview.processPayouts", icon: WalletCards, permission: "finance.manage" },
  { href: "/admin/coupons/new", label: "admin.overview.newCoupon", icon: BadgePercent, permission: "coupons.manage" },
  { href: "/admin/blog/new", label: "admin.overview.writeArticle", icon: FilePlus2, permission: "blog.manage" },
  { href: "/admin/support?status=open", label: "admin.overview.openTickets", icon: LifeBuoy, permission: "support.view" },
];

const BOOKING_ORDER: { status: ReservationStatus; bar: string }[] = [
  { status: "confirmed", bar: "bg-teal" },
  { status: "completed", bar: "bg-success-bright" },
  { status: "pending", bar: "bg-warning" },
  { status: "cancelled", bar: "bg-danger/70" },
  { status: "declined", bar: "bg-ink-disabled" },
];

type Tone = "neutral" | "warning" | "danger";

/**
 * The Stayverz API's work queues (GET /v1/admin/dashboard → queues) as "Needs attention" rows: label, where in
 * the console the work is done, icon and how urgent a non-zero count is. A queue without a console page yet
 * has no link. The API only sends queues the staff member may act on.
 */
const QUEUE_ROWS: Record<string, { label: MessageKey; href?: string; icon: LucideIcon; tone: Tone }> = {
  verifications: { label: "admin.queue.verifications", href: "/admin/hosts?status=pending", icon: Users, tone: "warning" },
  listing_reviews: { label: "admin.queue.listing_reviews", href: "/admin/listings?status=pending", icon: House, tone: "warning" },
  approvals: { label: "admin.queue.approvals", href: "/admin/approvals?status=pending", icon: CheckCheck, tone: "warning" },
  payouts_to_recommend: { label: "admin.queue.payouts_to_recommend", href: "/admin/finance/payouts?status=pending", icon: WalletCards, tone: "warning" },
  payouts_to_approve: { label: "admin.queue.payouts_to_approve", href: "/admin/finance/payouts?status=pending", icon: WalletCards, tone: "warning" },
  payouts_to_pay: { label: "admin.queue.payouts_to_pay", href: "/admin/finance/payouts?status=pending", icon: WalletCards, tone: "warning" },
  refunds_need_help: { label: "admin.queue.refunds_need_help", href: "/admin/finance/refunds", icon: Undo2, tone: "danger" },
  claims: { label: "admin.queue.claims", href: "/admin/resolution", icon: Scale, tone: "danger" },
  chargebacks: { label: "admin.queue.chargebacks", href: "/admin/finance/transactions", icon: ArrowLeftRight, tone: "danger" },
  support_cases: { label: "admin.queue.support_cases", href: "/admin/support?status=open", icon: LifeBuoy, tone: "warning" },
  risk_flags: { label: "admin.queue.risk_flags", icon: ShieldAlert, tone: "danger" },
  ai_orders: { label: "admin.queue.ai_orders", icon: Bot, tone: "warning" },
};

/** Today's arrivals, departures, guests staying and new bookings (Bangladesh time), from the API. */
function TodayStrip({ today, t, format }: { today: LiveDashboard["today"]; t: (key: MessageKey) => string; format: { number: (n: number) => string } }) {
  const items: { label: MessageKey; value: number }[] = [
    { label: "admin.today.checkIns", value: today.checkIns },
    { label: "admin.today.checkOuts", value: today.checkOuts },
    { label: "admin.today.staying", value: today.staying },
    { label: "admin.today.newBookings", value: today.newBookings },
  ];
  return (
    <section aria-label={t("admin.today.title")} className="mt-6 rounded-card border border-border/80 bg-surface px-5 py-4 shadow-card">
      <p className="text-[13px] font-medium text-ink-subtle">{t("admin.today.title")}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="truncate text-[12px] text-ink-subtle">{t(item.label)}</dt>
            <dd className="text-[20px] font-semibold tabular-nums tracking-[-0.01em] text-ink">{format.number(item.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Kpi({ label, value, icon: Icon, href, children }: { label: string; value: string; icon: LucideIcon; href?: string; children?: React.ReactNode }) {
  const body = (
    <>
      <div className="flex items-center gap-2.5 text-[13px] font-medium text-ink-subtle">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-gradient-to-b from-surface to-surface-subtle text-ink-secondary shadow-card ring-1 ring-inset ring-border/80 transition-colors group-hover:text-primary" aria-hidden="true">
          <Icon className="size-3.5" strokeWidth={2} />
        </span>
        <span className="min-w-0 leading-[18px]">{label}</span>
      </div>
      <p className="mt-3 animate-rise truncate text-[18px] font-semibold leading-7 tracking-[-0.025em] tabular-nums text-ink sm:text-[24px] sm:leading-8 desktop:text-[22px] min-[1400px]:text-[28px] min-[1400px]:leading-9">{value}</p>
      <div className="mt-2 min-h-5 text-[12px] leading-5 text-ink-subtle">{children}</div>
    </>
  );
  const classes = "group block min-w-0 px-3.5 py-4 sm:px-5 desktop:py-5 wide:px-6";
  return href ? <Link href={href} className={cn(classes, "transition-colors duration-200 hover:bg-surface-subtle/50")}>{body}</Link> : <div className={classes}>{body}</div>;
}

async function AdminDashboardPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("dashboard.view");
  if (!allowed) return <NoAccess />;
  const can = (permission: AdminPermission) => hasPermission(staff.permissions, permission);
  const liveDashboard = isLiveArea("adminDashboard");

  // web Sprint 15: the redesigned dashboard on the Stayverz API
  if (liveDashboard) {
    const params = await searchParams;
    const asked = typeof params.period === "string" ? params.period : "30d";
    const period: PeriodKey = (PERIODS as readonly string[]).includes(asked) ? (asked as PeriodKey) : "30d";
    const from = typeof params.from === "string" ? params.from : undefined;
    const to = typeof params.to === "string" ? params.to : undefined;
    const [i18n, data] = await Promise.all([getI18n(), dashboardData({ period, from, to })]);
    // "Add new": only the shortcuts this person may use
    const shortcuts: Shortcut[] = SHORTCUTS.filter((s) => can(s.permission)).map((s) => ({ href: s.href, label: i18n.t(s.label), icon: s.icon }));
    return <LiveDashboardView data={data} i18n={i18n} shortcuts={shortcuts} params={{ from, to }} />;
  }
  const [{ t, format }, data, ops, sampleLatest] = await Promise.all([
    getI18n(),
    adminApi().overview(),
    adminOpsApi().overview(actorOf(staff)),
    // with the API the newest bookings come with the dashboard itself
    can("reservations.view") && !liveDashboard ? adminApi().reservations.list({ page: 1, pageSize: 5, sort: "createdAt", dir: "desc" }) : null,
  ]);
  const { users, listings, reservations, finance } = data;
  const live = data.live;
  // one shape for the "recent reservations" panel, from either source (the API list has no host name)
  const latest = live
    ? { items: live.recentBookings.map((b) => ({ ...b, hostName: "" })) }
    : sampleLatest;
  const date = (value: string) => format.date(dayOf(value), "dayMonth");
  // Compare the last completed month with the one before it; the running month is still partial.
  const lastMonth = addMonths(monthOf(todayInDhaka()), -1);
  const grossChange = monthChange(finance.monthly, lastMonth, (row) => row.gross);
  // Monthly rows carry commission only, so the platform-revenue trend is labelled as commission.
  const commissionChange = monthChange(finance.monthly, lastMonth, (row) => row.commission);
  const period = { current: format.month(lastMonth, "monthShort"), previous: format.month(addMonths(lastMonth, -1), "monthShort") };
  const activeShare = listings.total ? Math.round((listings.active / listings.total) * 100) : 0;
  const payoutTotal = finance.payoutsPending + finance.payoutsCompleted;
  const payoutShare = payoutTotal ? Math.round((finance.payoutsCompleted / payoutTotal) * 100) : 0;
  const shortcuts = SHORTCUTS.filter((item) => can(item.permission));

  const attention: { key: string; label: string; note: string; count: number; tone: Tone; href?: string; icon: LucideIcon }[] = [];
  if (can("approvals.view")) attention.push({ key: "approvals", label: t("admin.nav.approvals"), note: t("admin.ops.waitingForYou", { count: format.number(ops.myPendingApprovals) }), count: ops.pendingApprovals, tone: ops.myPendingApprovals ? "warning" : "neutral", href: "/admin/approvals?status=pending", icon: CheckCheck });
  if (can("listings.view")) attention.push({ key: "listings", label: t("admin.overview.pendingApprovals"), note: t("admin.overview.awaitingReview"), count: listings.pending, tone: listings.pending ? "warning" : "neutral", href: "/admin/listings?status=pending", icon: House });
  if (can("resolution.manage")) attention.push({ key: "resolution", label: t("admin.nav.resolution"), note: t("admin.ops.overdueCount", { count: format.number(ops.overdueClaims) }), count: ops.openClaims, tone: ops.overdueClaims ? "danger" : "neutral", href: "/admin/resolution", icon: Scale });
  if (can("finance.view")) attention.push({ key: "holds", label: t("admin.ops.payoutHolds"), note: t("admin.ops.payoutHoldsNote"), count: ops.payoutHolds, tone: ops.payoutHolds ? "danger" : "neutral", icon: PauseCircle });
  if (can("referrals.manage")) attention.push({ key: "referrals", label: t("admin.ops.flaggedReferrals"), note: t("admin.ops.selfReferralCheck"), count: ops.flaggedReferrals, tone: ops.flaggedReferrals ? "warning" : "neutral", href: "/admin/referrals?status=flagged", icon: Gift });
  if (can("providers.manage")) attention.push({ key: "providers", label: t("admin.ops.providerApplications"), note: t("admin.ops.pendingServices", { count: format.number(ops.pendingServices) }), count: ops.pendingProviders, tone: ops.pendingProviders ? "warning" : "neutral", href: "/admin/providers?status=pending", icon: Handshake });
  if (live) {
    // the API's queues replace the sample operations summary
    attention.length = 0;
    for (const queue of live.queues) {
      const row = QUEUE_ROWS[queue.key];
      if (!row) continue;
      attention.push({ key: queue.key, label: t(row.label), note: t("admin.queue.note"), count: queue.count, tone: queue.count ? row.tone : "neutral", href: row.href, icon: row.icon });
    }
  }
  attention.sort((a, b) => Number(b.count > 0) - Number(a.count > 0));
  const openItems = attention.filter((item) => item.count > 0).length;

  return (
    <>
      <PageHeader
        eyebrow={format.date(todayInDhaka(), "long")}
        title={t("admin.overview.title", { name: staff.name.split(" ")[0] ?? staff.name })}
        description={liveDashboard ? t("admin.overview.subtitle") : t("admin.mock.explain")}
        actions={
          <>
            {can("listings.moderate") && listings.pending ? (
              <ButtonLink href="/admin/listings?status=pending" variant="secondary" size="sm">{t("admin.overview.reviewListings")}</ButtonLink>
            ) : null}
            {can("reservations.create") ? (
              <ButtonLink href="/admin/reservations/new" size="sm" leadingIcon={<CalendarPlus className="size-4" aria-hidden="true" />}>{t("admin.booking.bookForGuest")}</ButtonLink>
            ) : null}
          </>
        }
      />

      <div className="admin-stagger">
      {/* Headline figures: one surface, divided, instead of a wall of cards. */}
      <section aria-label={t("admin.overview.keyFigures")} className="overflow-hidden rounded-card border border-border/80 bg-surface bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-surface-subtle)_60%,transparent),var(--color-surface)_70%)] shadow-card">
        <div className="grid grid-cols-2 divide-border/70 max-desktop:[&>*:nth-child(-n+2)]:border-b max-desktop:[&>*]:border-border/70 max-desktop:[&>*:nth-child(odd)]:border-r desktop:grid-cols-4 desktop:divide-x">
          {can("finance.view") ? (
            <>
              <Kpi label={t("admin.finance.gross")} value={format.money(finance.gross)} icon={Wallet} href="/admin/finance">
                {grossChange !== null ? <Delta value={grossChange} label={t("admin.overview.vsLastMonth", period)} /> : t("admin.finance.grossNote")}
              </Kpi>
              <Kpi label={t("admin.finance.platformRevenue")} value={format.money(finance.net)} icon={WalletCards} href="/admin/finance">
                {commissionChange !== null ? <Delta value={commissionChange} label={t("admin.overview.commissionVsLastMonth", period)} /> : t("admin.finance.commissionAndFees", { commission: format.money(finance.commission), fees: format.money(finance.serviceFees) })}
              </Kpi>
            </>
          ) : (
            <Kpi label={t("admin.overview.listings")} value={format.number(listings.total)} icon={House} href={can("listings.view") ? "/admin/listings" : undefined}>
              {t("admin.overview.activeListings", { count: format.number(listings.active) })}
            </Kpi>
          )}
          <Kpi label={t("admin.overview.reservations")} value={format.number(reservations.total)} icon={CalendarCheck2} href={can("reservations.view") ? "/admin/reservations" : undefined}>
            {t("admin.overview.reservationSplit", { confirmed: format.number(reservations.byStatus.confirmed), pending: format.number(reservations.byStatus.pending) })}
          </Kpi>
          <Kpi label={t("admin.overview.totalUsers")} value={format.number(users.total)} icon={Users} href={can("users.view") ? "/admin/hosts" : undefined}>
            <span className="block truncate">
              {live
                ? t("admin.overview.userSplitLive", { hosts: format.number(users.hosts), guests: format.number(users.guests), fresh: format.number(live.newUsersThisMonth) })
                : t("admin.overview.userSplit", { hosts: format.number(users.hosts), coHosts: format.number(users.coHosts), guests: format.number(users.guests) })}
            </span>
          </Kpi>
        </div>
      </section>

      {live && live.sections.bookings ? <TodayStrip today={live.today} t={t} format={format} /> : null}

      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {can("finance.view") ? (
          <Panel
            title={t("admin.finance.monthlyRevenue")}
            description={t("admin.finance.monthlyRevenueHelp")}
            actions={<TextLink href="/admin/finance">{t("admin.overview.openFinance")}</TextLink>}
          >
            <div className="pt-1">
              <RevenueChart data={finance.monthly} />
            </div>
          </Panel>
        ) : null}

        <Panel
          title={t("admin.overview.needsAttention")}
          description={openItems ? t("admin.overview.openItems", { count: format.number(openItems) }) : t("admin.overview.allClear")}
          flush
          className={can("finance.view") ? undefined : "wide:col-span-2"}
        >
          <ul className="divide-y divide-border/60">
            {attention.map((item) => {
              const row = (
                <>
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-sm", item.count === 0 ? "bg-surface-subtle text-ink-disabled" : item.tone === "danger" ? "bg-danger-tint text-danger" : item.tone === "warning" ? "bg-warning-tint text-warning" : "bg-surface-subtle text-ink-secondary")} aria-hidden="true">
                    <item.icon className="size-4" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[13.5px] font-medium leading-5", item.count ? "text-ink" : "text-ink-subtle")}>{item.label}</span>
                    <span className={cn("block truncate text-[12px] leading-4", item.tone === "danger" && item.count ? "text-danger" : "text-ink-subtle")}>{item.note}</span>
                  </span>
                  <span className={cn("min-w-7 rounded-full px-2 py-0.5 text-center text-[12px] font-semibold tabular-nums", item.count ? "bg-ink text-white" : "bg-surface-subtle text-ink-disabled")}>{format.number(item.count)}</span>
                </>
              );
              return (
                <li key={item.key}>
                  {item.href ? (
                    <Link href={item.href} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-subtle/60">{row}<ArrowRight className="size-3.5 shrink-0 text-ink-disabled transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" /></Link>
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-3">{row}<span className="w-3.5" /></div>
                  )}
                </li>
              );
            })}
          </ul>
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-6 text-[13px] text-ink-subtle"><AlertTriangle className="size-4" aria-hidden="true" />{t("admin.overview.allClear")}</p>
          ) : null}
        </Panel>
      </div>

      {/* Mix and health: booking status distribution, listing and payout progress, shortcuts. */}
      <div className="mt-6 grid gap-6 desktop:grid-cols-2 wide:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
        <Panel title={t("admin.overview.bookingMix")} description={t("admin.overview.bookingMixHelp", { count: format.number(reservations.total) })}>
          <div className="flex h-2.5 origin-left animate-grow-x overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
            {BOOKING_ORDER.map(({ status, bar }) => {
              const share = reservations.total ? (reservations.byStatus[status] / reservations.total) * 100 : 0;
              return share ? <span key={status} className={cn("h-full border-r-2 border-surface last:border-r-0", bar)} style={{ width: `${share}%` }} /> : null;
            })}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            {BOOKING_ORDER.map(({ status, bar }) => (
              <div key={status} className="min-w-0">
                <dt className="flex items-center gap-1.5 text-[12px] text-ink-subtle"><span className={cn("size-2 rounded-full", bar)} aria-hidden="true" />{t(`admin.status.${status}`)}</dt>
                <dd className="mt-0.5 text-[17px] font-semibold tabular-nums tracking-[-0.01em] text-ink">
                  {format.number(reservations.byStatus[status])}
                  <span className="ml-1.5 text-[12px] font-medium text-ink-subtle">{reservations.total ? Math.round((reservations.byStatus[status] / reservations.total) * 100) : 0}%</span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title={t("admin.overview.platformHealth")}>
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13px] font-medium text-ink">{t("admin.overview.listings")}</p>
                <p className="text-[12px] tabular-nums text-ink-subtle">{t("admin.overview.activeListings", { count: format.number(listings.active) })} / {format.number(listings.total)}</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true"><span className="block h-full origin-left animate-grow-x rounded-full bg-teal" style={{ width: `${activeShare}%` }} /></div>
              <p className="mt-1.5 text-[12px] text-ink-subtle">{listings.pending ? t("admin.overview.pendingCount", { count: format.number(listings.pending) }) : t("admin.overview.awaitingReviewNone")}</p>
            </div>
            {can("finance.view") ? (
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[13px] font-medium text-ink">{t("admin.nav.payouts")}</p>
                  <p className="text-[12px] tabular-nums text-ink-subtle">{t("admin.finance.completedAmount", { amount: format.money(finance.payoutsCompleted) })}</p>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-warning-tint" aria-hidden="true"><span className="block h-full origin-left animate-grow-x rounded-full bg-success-bright" style={{ width: `${payoutShare}%` }} /></div>
                <p className="mt-1.5 text-[12px] text-ink-subtle">
                  <Link href="/admin/finance/payouts?status=pending" className="font-medium text-warning hover:underline">{format.money(finance.payoutsPending)}</Link> {t("admin.overview.pendingPayoutsSuffix")}
                </p>
              </div>
            ) : null}
            {can("finance.view") ? (
              <div className="flex items-center justify-between gap-3 rounded-tile bg-surface-subtle/70 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-subtle">{t("admin.finance.refundsAndCancellations")}</p>
                  <p className="text-[15px] font-semibold tabular-nums text-ink">{format.money(finance.refunds)}</p>
                </div>
                <TextLink href="/admin/finance/refunds">{t("admin.actions.viewAll")}</TextLink>
              </div>
            ) : null}
          </div>
        </Panel>

        {shortcuts.length ? (
          <Panel title={t("admin.overview.quickActions")} className="desktop:col-span-2 wide:col-span-1">
            <ul className="-mx-2 grid grid-cols-2 gap-1 desktop:grid-cols-3 wide:grid-cols-1">
              {shortcuts.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="group flex h-full items-center gap-3 rounded-sm px-2 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-border/80 bg-surface text-ink-secondary shadow-card transition-colors group-hover:border-primary/30 group-hover:text-primary" aria-hidden="true">
                      <item.icon className="size-4" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>

      {latest && latest.items.length ? (
        <Panel className="mt-6" title={t("admin.overview.recentReservations")} actions={<TextLink href="/admin/reservations">{t("admin.actions.viewAll")}</TextLink>} flush>
          <ul className="divide-y divide-border/60">
            {latest.items.map((item) => (
              <li key={item.id}>
                <Link href={live ? "/admin/reservations" /* booking pages move to the API in a later sprint */ : `/admin/reservations/${item.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-surface-subtle/60 desktop:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_120px_112px]">
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={item.guestName} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{item.guestName}</span>
                      <span className="block truncate text-[12px] text-ink-subtle">{item.code} · {item.listingTitle}</span>
                    </span>
                  </span>
                  <span className="hidden truncate text-[13px] text-ink-secondary desktop:block">{item.hostName}</span>
                  <span className="hidden text-[13px] tabular-nums text-ink-secondary desktop:block">{format.date(item.checkIn, "dayMonth")} – {format.date(item.checkOut, "dayMonth")}</span>
                  <span className="text-right text-[13.5px] font-semibold tabular-nums text-ink">{format.money(item.total)}</span>
                  <span className="col-span-2 flex justify-start desktop:col-span-1 desktop:justify-end"><StatusBadge status={item.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {/* transactions, verifications and registrations come with their own areas in later sprints */}
      {live ? null : (
      <div className="mt-6 grid gap-6 wide:grid-cols-2">
        {can("finance.view") ? (
          <Panel title={t("admin.overview.recentTransactions")} actions={<TextLink href="/admin/finance/transactions">{t("admin.actions.viewAll")}</TextLink>} flush>
            {data.recentTransactions.length === 0 ? <EmptyState icon={ArrowLeftRight} title={t("admin.table.emptyTitle")} /> : null}
            <ul className="divide-y divide-border/60">
              {data.recentTransactions.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-subtle/50">
                  <div className="min-w-0">
                    <Link href={`/admin/finance/transactions/${item.id}`} className="block truncate text-[13.5px] font-medium text-ink hover:underline">{item.reference}</Link>
                    <p className="truncate text-[12px] text-ink-subtle">{t(`admin.transactionType.${item.type}`)} · {item.hostName} · {date(item.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[13.5px] font-semibold tabular-nums text-ink">{format.money(item.amount)}</span>
                    <StatusBadge status={item.status} />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        {can("users.view") ? (
          <Panel title={t("admin.overview.pendingVerifications")} actions={<TextLink href="/admin/hosts?status=pending">{t("admin.actions.viewAll")}</TextLink>} flush>
            {data.pendingVerifications.length === 0 ? (
              <EmptyState icon={CheckCheck} title={t("admin.overview.noVerifications")} />
            ) : (
              <ul className="divide-y divide-border/60">
                {data.pendingVerifications.map((user) => (
                  <li key={user.id} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-subtle/50">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <Link href={`/admin/users/${user.id}`} className="block truncate text-[13.5px] font-medium text-ink hover:underline">{user.name}</Link>
                        <p className="truncate text-[12px] text-ink-subtle">{t(ROLE_LABEL[user.role])} · {user.city}</p>
                      </div>
                    </div>
                    <StatusBadge status={user.verification} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ) : null}
        {can("users.view") ? (
          <Panel title={t("admin.overview.recentRegistrations")} actions={<TextLink href="/admin/hosts?sort=joinedAt">{t("admin.actions.viewAll")}</TextLink>} flush>
            {data.recentUsers.length === 0 ? <EmptyState icon={UserPlus} title={t("admin.table.emptyTitle")} /> : null}
            <ul className="divide-y divide-border/60">
              {data.recentUsers.map((user) => (
                <li key={user.id} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-subtle/50">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <Link href={`/admin/users/${user.id}`} className="block truncate text-[13.5px] font-medium text-ink hover:underline">{user.name}</Link>
                      <p className="truncate text-[12px] text-ink-subtle">{user.email}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[12px] font-medium text-ink-secondary">{t(ROLE_LABEL[user.role])}</p>
                    <p className="text-[12px] text-ink-subtle">{date(user.joinedAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        {can("support.view") ? (
          <Panel title={t("admin.overview.recentSupport")} actions={<TextLink href="/admin/support">{t("admin.actions.viewAll")}</TextLink>} flush>
            {data.recentTickets.length === 0 ? <EmptyState icon={LifeBuoy} title={t("admin.table.emptyTitle")} /> : null}
            <ul className="divide-y divide-border/60">
              {data.recentTickets.map((ticket) => (
                <li key={ticket.id} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-subtle/50">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-subtle" aria-hidden="true"><LifeBuoy className="size-4" strokeWidth={1.9} /></span>
                    <div className="min-w-0">
                      <Link href={`/admin/support/${ticket.id}`} className="block truncate text-[13.5px] font-medium text-ink hover:underline">{ticket.subject}</Link>
                      <p className="truncate text-[12px] text-ink-subtle">{ticket.number} · {ticket.requesterName} · {t(`admin.priority.${ticket.priority}`)}</p>
                    </div>
                  </div>
                  <StatusBadge status={ticket.status} />
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
      )}
      </div>
    </>
  );
}

export default adminPage(AdminDashboardPage);
