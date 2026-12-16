import { Ban, CheckCircle2, KeyRound, Mail, MapPin, Phone, ShieldCheck, ShieldX, UserCheck } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Avatar } from "@/components/admin/avatar";
import { SubNav } from "@/components/admin/sub-nav";
import { DetailList, EmptyState, MetricCard, NoAccess, NotFoundPanel, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { ROLE_LABEL } from "@/config/roles";
import { passwordResetAction, setUserStatusAction, setVerificationAction } from "@/features/admin/actions";
import { AuditList } from "@/features/admin/components/audit-list";
import { CoHostPanel } from "@/features/admin/components/cohost-panel";
import { DocumentsPanel } from "@/features/admin/components/documents-panel";
import { PropertyCalendar } from "@/features/admin/components/property-calendar";
import { EditUserButton } from "@/features/admin/components/user-forms";
import { setPayoutHoldAction } from "@/features/admin/ops-actions";
import { dayOf, placeOf, todayInDhaka } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { adminApi, adminListingsApi, adminOpsApi, adminReservationsApi, adminUsersApi, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { isIsoMonth, monthOf, toIsoMonth } from "@/lib/dates/iso-date";
import { getI18n } from "@/lib/i18n/server";
import type { AdminReservation, AdminUserDetail } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.users.profile") };
}

const HOST_TABS = ["overview", "personal", "kyc", "listings", "reservations", "calendar", "earnings", "cohosts", "activity"] as const;
const GUEST_TABS = ["overview", "personal", "bookings", "payments", "referral", "wallet", "activity"] as const;
const COHOST_TABS = ["overview", "personal", "activity"] as const;
type Tab = (typeof HOST_TABS)[number] | (typeof GUEST_TABS)[number];

const TAB_LABEL = {
  overview: "admin.users.tabOverview",
  personal: "admin.users.tabPersonal",
  kyc: "admin.users.tabKyc",
  listings: "admin.nav.listings",
  reservations: "admin.nav.reservations",
  calendar: "admin.nav.calendar",
  earnings: "admin.users.tabEarnings",
  cohosts: "admin.users.tabCoHosts",
  activity: "admin.users.tabActivity",
  bookings: "admin.users.tabBookings",
  payments: "admin.users.tabPayments",
  referral: "admin.referral.panel",
  wallet: "admin.users.tabWallet",
} as const;

/** Tabs a staff member may open: each needs the permission for the data behind it. */
const TAB_PERMISSION: Partial<Record<Tab, AdminPermission>> = {
  listings: "listings.view",
  calendar: "listings.view",
  reservations: "reservations.view",
  bookings: "reservations.view",
  earnings: "finance.view",
  payments: "finance.view",
  referral: "referrals.manage",
  wallet: "referrals.manage",
  activity: "audit.view",
};

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/**
 * With the Users area on the Stayverz API (web Sprint 2) only these tabs show: their data is live. Listings,
 * bookings, calendar, money, referrals, wallet, co-hosts and activity come back as their areas move to the API,
 * so a real member is never shown next to sample bookings.
 */
const LIVE_TABS: readonly Tab[] = ["overview", "personal", "kyc"];

async function UserPage({ params, searchParams }: DetailPageProps) {
  const { staff, allowed } = await staffWith("users.view");
  if (!allowed) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const api = adminApi();
  const live = isLiveArea("users");
  const [user, { t, format }] = await Promise.all([adminUsersApi().get(id), getI18n()]);
  if (!user) return <NotFoundPanel />;
  const can = (permission: AdminPermission) => hasPermission(staff.permissions, permission);
  const isHost = user.role === "host";
  const isGuest = user.role === "guest";
  // with the API every member (host or guest) can have an identity check, so both get the live tabs
  // with Listings live too (web Sprint 3) a host's listings tab comes back
  // web Sprint 5: with Reservations live a member's bookings come back (host: on their listings; guest: their trips)
  const bookingsLive = isLiveArea("reservations");
  const liveTabs: readonly Tab[] = [
    ...LIVE_TABS,
    ...(isHost && isLiveArea("listings") ? (["listings"] as const) : []),
    ...(bookingsLive ? [isGuest ? ("bookings" as const) : ("reservations" as const)] : []),
  ];
  const available: readonly Tab[] = (live ? liveTabs : ((isHost ? HOST_TABS : isGuest ? GUEST_TABS : COHOST_TABS) as readonly Tab[])).filter((tab) => {
    const needed = TAB_PERMISSION[tab];
    return !needed || can(needed);
  });
  const tab: Tab = available.find((item) => item === one(query.tab)) ?? "overview";
  const listHref = isGuest ? "/admin/guests" : "/admin/hosts";
  const base = `/admin/users/${id}`;

  const statusActions = can("users.manage") ? (
    user.status === "active" || user.status === "invited" ? (
      <>
        <ActionButton action={setUserStatusAction.bind(null, id, "suspended")} label={t("admin.users.suspend")} confirmTitle={t("admin.users.suspendTitle", { name: user.name })} confirmBody={t("admin.users.suspendBody")} reason="required" successMessage={t("admin.users.statusChanged")} />
        {live ? null : <ActionButton action={setUserStatusAction.bind(null, id, "blocked")} label={t("admin.users.block")} icon={<Ban className="size-4" aria-hidden="true" />} confirmTitle={t("admin.users.blockTitle", { name: user.name })} confirmBody={t("admin.users.blockBody")} reason="required" variant="danger" successMessage={t("admin.users.statusChanged")} />}
      </>
    ) : user.status === "blocked" && live ? null : (
      <ActionButton action={setUserStatusAction.bind(null, id, "active")} label={t(user.status === "blocked" ? "admin.users.unblock" : "admin.users.reactivate")} icon={<UserCheck className="size-4" aria-hidden="true" />} confirmTitle={t("admin.users.reactivateTitle", { name: user.name })} variant="primary" successMessage={t("admin.users.statusChanged")} />
    )
  ) : null;

  const verifyActions = (!isGuest || live) && can("users.verify") ? (
    <>
      {live && user.verification !== "pending" ? null : user.verification !== "verified" ? (
        <ActionButton action={setVerificationAction.bind(null, id, "verified")} label={t("admin.users.verify")} icon={<ShieldCheck className="size-4" aria-hidden="true" />} confirmTitle={t("admin.users.verifyTitle", { name: user.name })} variant="primary" successMessage={t("admin.users.verificationChanged")} />
      ) : live ? null : (
        <ActionButton action={setVerificationAction.bind(null, id, "unverified")} label={t("admin.users.unverify")} confirmTitle={t("admin.users.unverifyTitle", { name: user.name })} reason="required" successMessage={t("admin.users.verificationChanged")} />
      )}
      {user.verification === "pending" ? (
        <ActionButton action={setVerificationAction.bind(null, id, "rejected")} label={t("admin.users.reject")} icon={<ShieldX className="size-4" aria-hidden="true" />} confirmTitle={t("admin.users.rejectTitle")} reason="required" variant="danger" successMessage={t("admin.users.verificationChanged")} />
      ) : null}
    </>
  ) : null;

  const body = await renderTab(tab, user, can, verifyActions, query);

  return (
    <>
      <header className="mb-5 rounded-card border border-border/80 bg-surface shadow-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] desktop:p-6">
        <TextLink href={listHref}>{`← ${t(isGuest ? "admin.nav.guests" : "admin.nav.hosts")}`}</TextLink>
        <div className="mt-4 flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={user.name} src={user.avatarUrl} size="lg" />
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-semibold leading-8 tracking-[-0.02em] text-ink">
                <span className="truncate">{user.name}</span>
                {user.verification === "verified" ? <CheckCircle2 className="size-5 text-teal" aria-label={t("admin.status.verified")} /> : null}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-small text-ink-secondary">
                <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-ink">{t(ROLE_LABEL[user.role])}</span>
                <StatusBadge status={user.status} />
                {!isGuest || live ? <StatusBadge status={user.verification} /> : null}
                <span className="inline-flex items-center gap-1"><Mail className="size-3.5" aria-hidden="true" />{user.email}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {can("users.manage") ? <EditUserButton user={user} /> : null}
            {can("users.password_reset") && !isGuest ? (
              <ActionButton action={passwordResetAction.bind(null, id)} label={t("admin.users.sendReset")} icon={<KeyRound className="size-4" aria-hidden="true" />} confirmTitle={t("admin.users.sendResetTitle")} confirmBody={t("admin.users.sendResetBody", { email: user.email })} reason="required" successMessage={t("admin.users.resetSent", { email: user.email })} />
            ) : null}
            {can("reservations.create") && (isGuest || live) && user.status === "active" ? <ButtonLink href={`/admin/reservations/new?guest=${id}`} variant="secondary" size="sm">{t("admin.booking.bookForGuest")}</ButtonLink> : null}
            {statusActions}
          </div>
        </div>
      </header>

      <SubNav current={tab === "overview" ? base : `${base}?tab=${tab}`} items={available.map((item) => ({ href: item === "overview" ? base : `${base}?tab=${item}`, label: t(TAB_LABEL[item]) }))} />

      {body}
    </>
  );

  async function renderTab(tab: Tab, user: AdminUserDetail, canFn: (permission: AdminPermission) => boolean, verifyActions: ReactNode, query: Record<string, string | string[] | undefined>): Promise<ReactNode> {
    const all = { page: 1, pageSize: 20 };
    switch (tab) {
      case "overview": {
        const [recent, wallet] = await Promise.all([
          canFn("reservations.view") && (!live || bookingsLive) ? adminReservationsApi().list({ page: 1, pageSize: 5, ...(isGuest ? { guestId: id } : { hostId: id }) }) : null,
          isGuest && canFn("referrals.manage") && !live ? adminOpsApi().referrals.wallets({ page: 1, pageSize: 1, role: "guest", q: id }) : null,
        ]);
        const balance = wallet?.items[0] ? Object.values(wallet.items[0].balances).reduce((sum, value) => sum + value, 0) : null;
        return (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
              {isHost ? (
                <>
                  <MetricCard label={t("admin.nav.listings")} value={format.number(user.listingsCount)} href={canFn("listings.view") && !live ? `${base}?tab=listings` : undefined} />
                  <MetricCard label={t("admin.nav.reservations")} value={format.number(user.bookingsCount)} href={canFn("reservations.view") && (!live || bookingsLive) ? `${base}?tab=reservations` : undefined} />
                  <MetricCard label={t("admin.users.earnings")} value={format.money(user.earnings)} href={canFn("finance.view") && !live ? `${base}?tab=earnings` : undefined} />
                  {live ? (
                    <MetricCard label={t("admin.users.lastActive")} value={user.lastActiveAt ? format.date(dayOf(user.lastActiveAt), "dayMonth") : "—"} />
                  ) : (
                    <MetricCard label={t("admin.users.tabCoHosts")} value={format.number(user.coHosts.filter((link) => link.hostId === id).length)} href={`${base}?tab=cohosts`} />
                  )}
                </>
              ) : isGuest ? (
                <>
                  <MetricCard label={t("admin.users.totalBookings")} value={format.number(user.bookingsCount)} href={canFn("reservations.view") && (!live || bookingsLive) ? `${base}?tab=bookings` : undefined} />
                  <MetricCard label={t("admin.users.totalSpent")} value={format.money(user.spent ?? 0)} href={canFn("finance.view") && !live ? `${base}?tab=payments` : undefined} />
                  <MetricCard label={t("admin.users.walletBalance")} value={balance === null ? "—" : format.money(balance)} href={canFn("referrals.manage") && !live ? `${base}?tab=wallet` : undefined} />
                  <MetricCard label={t("admin.users.lastActive")} value={user.lastActiveAt ? format.date(dayOf(user.lastActiveAt), "dayMonth") : "—"} />
                </>
              ) : (
                <>
                  <MetricCard label={t("admin.common.status")} value={<StatusBadge status={user.status} />} />
                  <MetricCard label={t("admin.users.coHostOf")} value={format.number(user.coHosts.length)} />
                </>
              )}
            </div>
            <div className="grid gap-6 wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Panel title={t("admin.users.profile")}>
                {contactList(user)}
              </Panel>
              {recent ? (
                <Panel title={t(isGuest ? "admin.users.recentBookings" : "admin.users.recentReservations")} actions={<TextLink href={`${base}?tab=${isGuest ? "bookings" : "reservations"}`}>{t("admin.actions.viewAll")}</TextLink>} flush>
                  {reservationList(recent.items, t("admin.users.noBookings"))}
                </Panel>
              ) : null}
              {user.role === "co_host" ? (
                <Panel title={t("admin.users.coHostOf")}>
                  {user.coHosts.length === 0 ? <p className="text-small text-ink-subtle">{t("admin.users.noCoHosts")}</p> : (
                    <ul className="grid gap-2">
                      {user.coHosts.map((link) => (
                        <li key={link.hostId} className="text-small"><TextLink href={`/admin/users/${link.hostId}?tab=cohosts`}>{link.hostName}</TextLink> · {t(`admin.cohostScope.${link.scope}`)}</li>
                      ))}
                    </ul>
                  )}
                </Panel>
              ) : null}
            </div>
          </div>
        );
      }
      case "personal":
        return (
          <div className="grid gap-6 wide:grid-cols-2">
            <Panel title={t("admin.users.tabPersonal")}>
              <DetailList
                items={[
                  { label: t("admin.users.fullName"), value: user.name },
                  { label: t("admin.users.email"), value: user.email },
                  { label: t("admin.users.phone"), value: user.phone ?? "—" },
                  { label: t("admin.users.city"), value: user.city },
                  { label: t("admin.users.address"), value: user.address ?? "—" },
                  { label: t("admin.users.joined"), value: format.date(dayOf(user.joinedAt), "dayMonthYear") },
                  { label: t("admin.users.lastActive"), value: user.lastActiveAt ? format.date(dayOf(user.lastActiveAt), "dayMonthYear") : "—" },
                  { label: t("admin.users.userId"), value: <code className="text-small">{user.id}</code> },
                ]}
              />
            </Panel>
            <Panel title={t("admin.users.adminNotes")} description={t("admin.users.adminNotesHelp")}>
              <p className="whitespace-pre-wrap text-small text-ink-secondary">{user.adminNotes || t("admin.users.noAdminNotes")}</p>
            </Panel>
          </div>
        );
      case "kyc":
        return (
          <Panel title={t("admin.users.identity")} description={t("admin.users.identityHelp")} actions={verifyActions}>
            <DocumentsPanel userId={id} documents={user.documents} canView={canFn("users.documents")} />
          </Panel>
        );
      case "listings": {
        const listings = await adminListingsApi().list({ ...all, hostId: id });
        return (
          <Panel title={t("admin.nav.listings")} actions={<span className="flex gap-2">{canFn("listings.create") && user.status === "active" && !isLiveArea("listings") ? <ButtonLink href={`/admin/listings/new?host=${id}`} size="sm">{t("admin.users.addListing")}</ButtonLink> : null}<ButtonLink href={`/admin/listings?host=${id}`} variant="secondary" size="sm">{t("admin.actions.viewAll")}</ButtonLink></span>} flush>
            {listings.items.length === 0 ? <EmptyState title={t("admin.users.noListings")} /> : (
              <ul className="divide-y divide-border">
                {listings.items.map((listing) => (
                  <li key={listing.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <TextLink href={`/admin/listings/${listing.id}`}>{listing.title}</TextLink>
                      <p className="text-caption text-ink-subtle">{[placeOf(listing), format.money(listing.nightlyPrice)].filter(Boolean).join(" · ")}</p>
                    </div>
                    <StatusBadge status={listing.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      }
      case "reservations":
      case "bookings": {
        const bookings = await adminReservationsApi().list({ ...all, ...(isGuest ? { guestId: id } : { hostId: id }) });
        return (
          <Panel title={t(tab === "bookings" ? "admin.users.tabBookings" : "admin.nav.reservations")} actions={<ButtonLink href={`/admin/reservations?${isGuest ? "guest" : "host"}=${id}`} variant="secondary" size="sm">{t("admin.actions.viewAll")}</ButtonLink>} flush>
            {reservationList(bookings.items, t("admin.users.noBookings"))}
          </Panel>
        );
      }
      case "calendar": {
        const current = monthOf(todayInDhaka());
        const raw = one(query.month);
        const month = raw && isIsoMonth(raw) ? toIsoMonth(raw) : current;
        const grid = await api.calendar.month({ month, hostId: id, page: 1, pageSize: 50 });
        return <PropertyCalendar grid={grid} canManage={canFn("listings.manage")} currentMonth={current} filter="all" search={{ q: "", address: "", phone: "", city: "" }} params={{ tab: "calendar", month }} pathname={base} compact />;
      }
      case "earnings": {
        const [payouts, holds, transactions] = await Promise.all([api.finance.payouts({ ...all, hostId: id }), adminOpsApi().payoutHolds.list(), api.finance.transactions({ ...all, hostId: id })]);
        const hold = holds.find((item) => item.hostId === id) ?? null;
        const paid = payouts.items.filter((item) => item.status === "completed").reduce((sum, item) => sum + item.amount, 0);
        const upcoming = payouts.items.filter((item) => item.status !== "completed" && item.status !== "failed").reduce((sum, item) => sum + item.amount, 0);
        const commission = transactions.items.reduce((sum, item) => sum + item.commission, 0);
        return (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
              <MetricCard label={t("admin.users.earnings")} value={format.money(user.earnings)} />
              <MetricCard label={t("admin.users.paidOut")} value={format.money(paid)} tone="success" />
              <MetricCard label={t("admin.users.upcomingPayouts")} value={format.money(upcoming)} />
              <MetricCard label={t("admin.finance.commission")} value={format.money(commission)} />
            </div>
            <Panel
              title={t("admin.users.payoutHistory")}
              actions={
                <span className="flex flex-wrap items-center gap-2">
                  {canFn("finance.manage") ? (
                    <ActionButton action={setPayoutHoldAction.bind(null, id, !hold)} label={hold ? t("admin.ops.releaseHold") : t("admin.ops.holdPayouts")} confirmTitle={hold ? t("admin.ops.releaseHoldTitle", { name: user.name }) : t("admin.ops.holdPayoutsTitle", { name: user.name })} confirmBody={hold ? undefined : t("admin.ops.holdPayoutsBody")} reason="required" variant={hold ? "primary" : "danger"} successMessage={t("admin.ops.actionSaved")} />
                  ) : null}
                  <TextLink href={`/admin/finance/payouts?host=${id}`}>{t("admin.actions.viewAll")}</TextLink>
                </span>
              }
              flush
            >
              {hold ? <p className="border-b border-border bg-warning-tint px-5 py-2.5 text-small text-warning">{t("admin.ops.onHoldSince", { by: hold.by, reason: hold.reason })}</p> : null}
              {payouts.items.length === 0 ? <EmptyState title={t("admin.users.noPayouts")} /> : (
                <ul className="divide-y divide-border">
                  {payouts.items.map((payout) => (
                    <li key={payout.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div>
                        <p className="text-small font-semibold tabular-nums text-ink">{format.money(payout.amount)}</p>
                        <p className="text-caption text-ink-subtle">{format.date(payout.scheduledFor, "dayMonthYear")} · {payout.account}</p>
                      </div>
                      <StatusBadge status={payout.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        );
      }
      case "payments": {
        const transactions = await api.finance.transactions({ ...all, guestId: id });
        return (
          <Panel title={t("admin.users.tabPayments")} actions={<TextLink href={`/admin/finance/transactions?q=${encodeURIComponent(user.name)}`}>{t("admin.actions.viewAll")}</TextLink>} flush>
            {transactions.items.length === 0 ? <EmptyState title={t("admin.users.noPayments")} /> : (
              <ul className="divide-y divide-border">
                {transactions.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <TextLink href={`/admin/finance/transactions/${item.id}`}>{item.reference}</TextLink>
                      <p className="text-caption text-ink-subtle">{`${t(`admin.transactionType.${item.type}`)} · ${t(`admin.method.${item.method}`)} · ${format.date(dayOf(item.createdAt), "dayMonthYear")}`}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-small font-semibold tabular-nums">{format.money(item.amount)}</span>
                      <StatusBadge status={item.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      }
      case "referral": {
        const referral = await adminOpsApi().referrals.codeFor(id);
        return (
          <Panel title={t("admin.referral.panel")} actions={<TextLink href={`/admin/referrals?q=${referral.code}`}>{t("admin.actions.viewAll")}</TextLink>}>
            <DetailList
              items={[
                { label: t("admin.ops.code"), value: <code className="select-all font-semibold">{referral.code}</code> },
                { label: t("admin.referral.link"), value: <code className="select-all break-all text-caption">{referral.url}</code> },
                { label: t("admin.referral.referred"), value: format.number(referral.referred) },
                { label: t("admin.referral.earned"), value: format.money(referral.earned) },
                { label: t("admin.referral.referredBy"), value: referral.referredBy ? <TextLink href={`/admin/users/${referral.referredBy.referrer.id}`}>{`${referral.referredBy.referrer.name} (${referral.referredBy.code}) · ${t(`admin.status.${referral.referredBy.status}`)}`}</TextLink> : "—" },
              ]}
            />
          </Panel>
        );
      }
      case "wallet": {
        const wallets = await adminOpsApi().referrals.wallets({ page: 1, pageSize: 1, role: "guest", q: id });
        const wallet = wallets.items.find((item) => item.userId === id) ?? null;
        if (!wallet) return <Panel><EmptyState title={t("admin.users.noWallet")} /></Panel>;
        return (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 desktop:grid-cols-5">
              {(Object.entries(wallet.balances) as [keyof typeof wallet.balances, number][]).map(([kind, amount]) => (
                <MetricCard key={kind} label={t(`admin.ops.wallet.${kind}`)} value={format.money(amount)} />
              ))}
            </div>
            <Panel title={t("admin.users.walletHistory")} actions={<TextLink href={`/admin/referrals/wallets?q=${id}`}>{t("admin.actions.viewAll")}</TextLink>} flush>
              {wallet.entries.length === 0 ? <EmptyState title={t("admin.users.noWalletEntries")} /> : (
                <ul className="divide-y divide-border">
                  {wallet.entries.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="text-small font-semibold text-ink">{t(`admin.ops.wallet.${entry.kind}`)}</p>
                        <p className="truncate text-caption text-ink-subtle">{`${format.date(dayOf(entry.at), "dayMonthYear")}${entry.note ? ` · ${entry.note}` : ""}`}</p>
                      </div>
                      <span className={entry.amount < 0 ? "text-small font-semibold tabular-nums text-danger" : "text-small font-semibold tabular-nums text-success"}>{format.money(entry.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        );
      }
      case "cohosts": {
        const [candidates, listings] = await Promise.all([
          canFn("users.manage") ? api.users.list({ page: 1, pageSize: 100, role: "co_host" }) : null,
          api.listings.list({ page: 1, pageSize: 100, hostId: id }),
        ]);
        return (
          <Panel title={t("admin.users.coHostAccess")} description={t("admin.users.coHostHelp")}>
            <CoHostPanel hostId={id} links={user.coHosts} listings={listings.items.map((item) => ({ id: item.id, title: item.title }))} candidates={(candidates?.items ?? []).filter((item) => item.status === "active" || item.status === "invited").map((item) => ({ id: item.id, name: item.name }))} editable={canFn("users.manage")} />
          </Panel>
        );
      }
      case "activity": {
        const activity = await api.audit.list({ page: 1, pageSize: 30, hostId: id });
        return (
          <Panel title={t("admin.users.activity")} actions={<TextLink href={`/admin/audit?host=${id}`}>{t("admin.actions.viewAll")}</TextLink>} flush>
            <AuditList entries={activity.items} />
          </Panel>
        );
      }
    }
  }

  function contactList(user: AdminUserDetail): ReactNode {
    const row = (icon: ReactNode, label: string, value: ReactNode) => (
      <li className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink-subtle">{icon}</span>
        <span className="min-w-0">
          <span className="block text-caption text-ink-subtle">{label}</span>
          <span className="block break-words text-small text-ink">{value}</span>
        </span>
      </li>
    );
    return (
      <ul className="grid gap-3">
        {row(<Mail className="size-4" aria-hidden="true" />, t("admin.users.email"), user.email)}
        {row(<Phone className="size-4" aria-hidden="true" />, t("admin.users.phone"), user.phone ?? "—")}
        {row(<MapPin className="size-4" aria-hidden="true" />, t("admin.users.address"), [user.address, user.city].filter(Boolean).join(", "))}
        {row(<CheckCircle2 className="size-4" aria-hidden="true" />, t("admin.users.joined"), format.date(dayOf(user.joinedAt), "dayMonthYear"))}
      </ul>
    );
  }

  function reservationList(items: AdminReservation[], empty: string): ReactNode {
    if (items.length === 0) return <EmptyState title={empty} />;
    return (
      <ul className="divide-y divide-border">
        {items.map((reservation) => (
          <li key={reservation.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="min-w-0">
              <TextLink href={`/admin/reservations/${reservation.id}`}>{reservation.code}</TextLink>
              <p className="truncate text-caption text-ink-subtle">{reservation.listingTitle} · {format.date(reservation.checkIn, "dayMonth")} – {format.date(reservation.checkOut, "dayMonth")}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-small font-semibold tabular-nums">{format.money(reservation.total)}</span>
              <StatusBadge status={reservation.liveStatus ?? reservation.status} />
            </div>
          </li>
        ))}
      </ul>
    );
  }
}

export default adminPage(UserPage);
