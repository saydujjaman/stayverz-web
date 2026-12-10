/*
 * File: features/admin/components/live-money.tsx — the Finance screens on the Stayverz API (web Sprint 6).
 *
 * Why: when Finance is live (config/live-areas.ts) the pages under /admin/finance render these server components
 * instead of their sample-data versions. They show the API's own words and steps:
 *   LiveMoneyOverview  /admin/finance                    money in and out, commission, fees, payouts, 12 months, rates
 *   LiveTransactions   /admin/finance/transactions       payments, refunds and payouts in one list
 *   LiveTransaction    /admin/finance/transactions/:ref  one movement in full
 *   LiveRefunds        /admin/finance/refunds            refunds; retry a failed one or close it with a reference
 *   LivePayouts        /admin/finance/payouts            payouts by step; run the payout run now
 *   LivePayout         /admin/finance/payouts/:id        one payout: earnings, history and the next step for you
 *
 * Data: services/stayverz/money.ts (GET /v1/admin/finance/…). Actions: features/admin/money-actions.ts. The API
 * decides which payout steps this person may take (four-eyes, host lock, permissions); only those buttons show.
 */
import { Banknote, Play } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { DetailList, EmptyState, MetricCard, MetricGrid, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { completeRefundAction, payoutStepAction, retryRefundAction, runPayoutsAction } from "@/features/admin/money-actions";
import { dayOf, formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { MoneyMovement, MoneyMovementDetail, MoneyOverview, MoneyPayout, MoneyPayoutRow, MoneyRefund, PayoutAction } from "@/services/stayverz/money";
import type { Page } from "@/types/admin";

type Params = Record<string, string | string[] | undefined>;

/** "manual_required" → "Manual required" for API words without a translation. */
const humanize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—");

/** Shared helpers bound to the request's language. */
function helpers(i18n: I18n) {
  const { t, language } = i18n;
  return {
    when: (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—"),
    word: (prefix: string, value: string | null) => (value ? t(`${prefix}.${value}` as MessageKey) || humanize(value) : "—"),
    person: (p: { id: string; displayName: string } | null) => (p ? <TextLink href={`/admin/users/${p.id}`}>{p.displayName || "—"}</TextLink> : "—"),
  };
}

// ───────────────────────── overview ─────────────────────────

export function LiveMoneyOverview({ data: o, i18n }: { data: MoneyOverview; i18n: I18n }) {
  const { t, format } = i18n;
  return (
    <>
      <PageHeader title={t("admin.finance.title")} description={t("admin.money.subtitle")} />
      <div className="admin-stagger">
        <MetricGrid>
          <MetricCard label={t("admin.money.moneyIn")} value={format.money(o.moneyIn)} note={t("admin.money.moneyInNote")} href="/admin/finance/transactions?kind=payment" />
          <MetricCard label={t("admin.money.refunded")} value={format.money(o.refunded)} note={o.refundsOpen ? t("admin.money.refundsOpenNote", { amount: format.money(o.refundsOpen) }) : undefined} href="/admin/finance/refunds" />
          <MetricCard label={t("admin.finance.commission")} value={format.money(o.commission)} note={t("admin.finance.hostCommissionNote", { rate: format.percent(o.settings.hostCommissionRate) })} />
          <MetricCard label={t("admin.finance.serviceFees")} value={format.money(o.serviceFees)} note={t("admin.finance.serviceFeeNote", { rate: format.percent(o.settings.guestServiceFeeRate) })} />
          <MetricCard label={t("admin.finance.platformRevenue")} value={format.money(o.platformRevenue)} note={t("admin.money.platformRevenueNote")} tone="success" />
          <MetricCard label={t("admin.money.chargesKept")} value={format.money(o.chargesKept)} note={t("admin.money.chargesKeptNote")} />
          <MetricCard label={t("admin.money.payoutsOpen")} value={format.money(o.payoutsOpen.amount)} note={t("admin.money.payoutsCount", { count: format.number(o.payoutsOpen.count) })} tone={o.payoutsOpen.count ? "warning" : "neutral"} href="/admin/finance/payouts?status=open" />
          <MetricCard label={t("admin.money.payoutsPaid")} value={format.money(o.payoutsPaid.amount)} note={t("admin.money.payoutsCount", { count: format.number(o.payoutsPaid.count) })} tone="success" href="/admin/finance/payouts?status=paid" />
          <MetricCard label={t("admin.money.waitingAvailable")} value={format.money(o.waitingAvailable.amount)} note={t("admin.money.hostsCount", { count: format.number(o.waitingAvailable.hosts) })} />
          <MetricCard label={t("admin.money.waitingPending")} value={format.money(o.waitingPending.amount)} note={t("admin.money.waitingPendingNote")} />
          {o.refundsNeedingHand ? (
            <MetricCard label={t("admin.money.refundsNeedingHand")} value={format.number(o.refundsNeedingHand)} tone="danger" href="/admin/finance/refunds?status=open" />
          ) : null}
        </MetricGrid>
        <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel title={t("admin.finance.monthlyRevenue")} description={t("admin.money.monthlyHelp")}>
            <RevenueChart data={o.monthly} />
          </Panel>
          <Panel title={t("admin.finance.commissionTitle")} description={t("admin.money.ratesHelp")} actions={<TextLink href="/admin/settings?group=billing,booking,payout">{t("admin.money.changeRates")}</TextLink>}>
            <DetailList
              columns={1}
              items={[
                { label: t("admin.finance.hostCommission"), value: format.percent(o.settings.hostCommissionRate) },
                { label: t("admin.finance.guestServiceFee"), value: format.percent(o.settings.guestServiceFeeRate) },
                { label: t("admin.money.minPayout"), value: format.money(o.settings.minPayout) },
                { label: t("admin.money.payoutApproval"), value: t(o.settings.payoutApproval ? (o.settings.fourEyes ? "admin.money.approvalFourEyes" : "admin.money.approvalOn") : "admin.money.approvalOff") },
                { label: t("admin.money.payoutTiming"), value: t("admin.money.payoutTimingValue") },
              ]}
            />
          </Panel>
        </div>
      </div>
    </>
  );
}

// ───────────────────────── every movement ─────────────────────────

const KINDS = ["payment", "refund", "payout"] as const;
const TX_STATUSES = ["succeeded", "pending", "processing", "failed", "manual_required", "cancelled", "initiated", "recommended", "approved", "sent_back", "paid"] as const;

export function LiveTransactions({ page, i18n, params }: { page: Page<MoneyMovement>; i18n: I18n; params: Params }) {
  const { t, format } = i18n;
  const { word } = helpers(i18n);
  const columns: Column<MoneyMovement>[] = [
    { key: "date", header: t("admin.common.date"), cell: (row) => format.date(dayOf(row.at), "dayMonth"), sort: "at", className: "whitespace-nowrap" },
    { key: "kind", header: t("admin.common.type"), cell: (row) => <span>{word("admin.money.kind", row.kind)}{row.detail && row.kind !== "payout" ? <span className="block text-caption text-ink-subtle">{word(row.kind === "payment" ? "admin.bookings.purpose" : "admin.bookings.refundReason", row.detail)}</span> : null}</span> },
    { key: "ref", header: t("admin.finance.reference"), cell: (row) => <span className="font-mono text-small">{row.reference ?? "—"}</span>, desktopOnly: true },
    { key: "booking", header: t("admin.common.reservation"), cell: (row) => (row.booking ? row.booking.code : "—"), desktopOnly: true },
    { key: "host", header: t("admin.common.host"), cell: (row) => row.host?.displayName ?? "—", desktopOnly: true },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guest?.displayName ?? "—", desktopOnly: true },
    { key: "how", header: t("admin.finance.method"), cell: (row) => (row.provider ? word("admin.bookings.provider", row.provider) : row.method ? humanize(row.method) : "—"), desktopOnly: true },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => <span className={row.direction === "in" ? "text-success" : undefined}>{row.direction === "in" ? "+ " : "− "}{format.money(row.amount)}</span>, sort: "amount", align: "right", className: "whitespace-nowrap" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.transactions")} description={t("admin.money.transactionsHelp")} />
      <ListToolbar
        placeholder={t("admin.money.searchTransactions")}
        dateRange
        filters={[
          { name: "kind", multiple: true, label: t("admin.common.allTypes"), options: KINDS.map((value) => ({ value, label: t(`admin.money.kind.${value}`) })) },
          { name: "status", multiple: true, label: t("admin.common.allStatuses"), options: TX_STATUSES.map((value) => ({ value, label: t(`admin.status.${value}`) })) },
        ]}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.ref} rowHref={(row) => `/admin/finance/transactions/${row.ref}`} pathname="/admin/finance/transactions" params={params} />
    </>
  );
}

export function LiveTransaction({ item, i18n }: { item: MoneyMovementDetail; i18n: I18n }) {
  const { t, format } = i18n;
  const { when, word, person } = helpers(i18n);
  const p = item.payment;
  const r = item.refund;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/finance/transactions", label: t("admin.nav.transactions") }}
        title={item.reference ?? word("admin.money.kind", item.kind)}
        description={word("admin.money.kind", item.kind)}
        actions={<StatusBadge status={item.status} />}
      />
      <div className="grid gap-6 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title={t("admin.finance.transactionDetail")}>
          <DetailList
            items={[
              { label: t("admin.common.amount"), value: <span className="text-h3">{item.direction === "in" ? "+ " : "− "}{format.money(item.amount)}</span> },
              { label: t("admin.common.date"), value: when(item.at) },
              { label: t("admin.finance.method"), value: item.provider ? `${word("admin.bookings.provider", item.provider)}${item.method ? ` (${humanize(item.method)})` : ""}` : item.method ? humanize(item.method) : "—" },
              { label: t("admin.common.reservation"), value: item.booking ? <TextLink href={`/admin/reservations/${item.booking.id}`}>{item.booking.code}</TextLink> : "—" },
              { label: t("admin.common.host"), value: person(item.host) },
              { label: t("admin.common.guest"), value: person(item.guest) },
              ...(p
                ? [
                    { label: t("admin.money.purpose"), value: word("admin.bookings.purpose", p.purpose) },
                    { label: t("admin.money.bookingAmount"), value: format.money(p.bookingAmount) },
                    ...(p.surcharge ? [{ label: t("admin.money.surcharge"), value: format.money(p.surcharge) }] : []),
                    ...(p.gatewayFee != null ? [{ label: t("admin.money.gatewayFee"), value: format.money(p.gatewayFee) }] : []),
                    ...(p.refunded ? [{ label: t("admin.bookings.refunded"), value: format.money(p.refunded) }] : []),
                    ...(p.charge ? [{ label: t("admin.money.chargedIn"), value: `${p.charge.currency} ${format.number(p.charge.amountMinor / 100)}` }] : []),
                    { label: t("admin.money.gatewayIds"), value: [p.providerTxnId, p.providerRef].filter(Boolean).join(" · ") || "—" },
                    ...(p.recordedBy ? [{ label: t("admin.money.recordedBy"), value: person(p.recordedBy) }] : []),
                    ...(p.failureReason ? [{ label: t("admin.money.failure"), value: <span className="text-danger">{p.failureReason}</span> }] : []),
                  ]
                : []),
              ...(r
                ? [
                    { label: t("admin.audit.reason"), value: word("admin.bookings.refundReason", r.reason) },
                    { label: t("admin.money.hostShare"), value: format.money(r.hostShare) },
                    { label: t("admin.money.feeShare"), value: format.money(r.feeShare) },
                    { label: t("admin.money.attempts"), value: format.number(r.attempts) },
                    { label: t("admin.money.paidFrom"), value: <TextLink href={`/admin/finance/transactions/${r.paymentRef}`}>{t("admin.money.thePayment")}</TextLink> },
                    ...(r.completedBy ? [{ label: t("admin.money.closedBy"), value: person(r.completedBy) }] : []),
                    ...(r.note ? [{ label: t("admin.money.note"), value: r.note }] : []),
                    ...(r.lastError ? [{ label: t("admin.money.failure"), value: <span className="text-danger">{r.lastError}</span> }] : []),
                  ]
                : []),
              ...(item.payout ? [{ label: t("admin.money.payout"), value: <TextLink href={`/admin/finance/payouts/${item.payout.id}`}>{item.payout.code}</TextLink> }] : []),
            ]}
          />
        </Panel>
        {p && p.refunds.length ? (
          <Panel title={t("admin.bookings.refunds")} flush>
            <ul className="divide-y divide-border">
              {p.refunds.map((x) => (
                <li key={x.ref} className="flex items-center justify-between gap-2 px-5 py-3 text-small">
                  <TextLink href={`/admin/finance/transactions/${x.ref}`}>{format.money(x.amount)}</TextLink>
                  <span className="text-caption text-ink-subtle">{word("admin.bookings.refundReason", x.reason)} · {when(x.at)}</span>
                  <StatusBadge status={x.status} />
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
    </>
  );
}

// ───────────────────────── refunds ─────────────────────────

const REFUND_TABS: { value: string; label: MessageKey; count: string | null }[] = [
  { value: "open", label: "admin.money.tabOpen", count: "open" },
  { value: "manual_required", label: "admin.status.manual_required", count: "manual_required" },
  { value: "failed", label: "admin.status.failed", count: "failed" },
  { value: "succeeded", label: "admin.status.succeeded", count: "succeeded" },
  // "all" (not empty): the page opens on the open ones, so "all" has to be asked for
  { value: "all", label: "admin.common.all", count: null },
];

export function LiveRefunds({ page, i18n, params, canManage }: { page: Page<MoneyRefund> & { counts: Record<string, number> }; i18n: I18n; params: Params; canManage: boolean }) {
  const { t, format } = i18n;
  const { word } = helpers(i18n);
  const total = Object.entries(page.counts).filter(([key]) => key !== "open").reduce((sum, [, n]) => sum + n, 0);
  const columns: Column<MoneyRefund>[] = [
    { key: "code", header: t("admin.common.reservation"), cell: (row) => <TextLink href={`/admin/reservations/${row.bookingId}`}>{row.bookingCode}</TextLink> },
    { key: "requested", header: t("admin.finance.requested"), cell: (row) => format.date(dayOf(row.createdAt), "dayMonth"), sort: "createdAt", className: "whitespace-nowrap" },
    { key: "guest", header: t("admin.common.guest"), cell: (row) => row.guest?.displayName ?? "—", desktopOnly: true },
    { key: "reason", header: t("admin.audit.reason"), cell: (row) => word("admin.bookings.refundReason", row.reason), desktopOnly: true },
    { key: "how", header: t("admin.finance.method"), cell: (row) => word("admin.bookings.provider", row.provider), desktopOnly: true },
    { key: "amount", header: t("admin.finance.refundAmount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right", className: "whitespace-nowrap" },
    {
      key: "status",
      header: t("admin.common.status"),
      cell: (row) => (
        <span className="flex flex-col gap-0.5">
          <StatusBadge status={row.status} />
          {row.lastError && row.status !== "succeeded" ? <span className="line-clamp-2 text-caption text-danger">{row.lastError}</span> : null}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      desktopOnly: !canManage,
      cell: (row) =>
        canManage && (row.canRetry || row.canComplete) ? (
          <div className="flex flex-wrap justify-end gap-1.5">
            {row.canRetry ? (
              <ActionButton action={retryRefundAction.bind(null, row.id)} label={t("admin.money.retry")} confirmTitle={t("admin.money.retryTitle", { amount: format.money(row.amount) })} reason="none" successMessage={t("admin.money.retried")} />
            ) : null}
            {row.canComplete ? (
              <FormDialog
                action={completeRefundAction.bind(null, row.id)}
                label={t("admin.money.sentByHand")}
                title={t("admin.money.sentByHandTitle", { amount: format.money(row.amount), guest: row.guest?.displayName ?? "" })}
                description={t("admin.money.sentByHandHelp")}
                fields={[{ name: "reference", label: t("admin.finance.reference"), type: "text", required: true, helper: t("admin.money.referenceRule") }]}
                reason="optional"
                variant="primary"
                successMessage={t("admin.money.refundClosed")}
              />
            ) : null}
          </div>
        ) : null,
    },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.refunds")} description={t("admin.money.refundsHelp")} />
      <FilterTabs pathname="/admin/finance/refunds" params={params} name="status" options={REFUND_TABS.map((tab) => ({ value: tab.value, label: t(tab.label), count: tab.count ? page.counts[tab.count] ?? 0 : total }))} />
      <ListToolbar placeholder={t("admin.money.searchRefunds")} dateRange />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/finance/transactions/refund-${row.id}`} pathname="/admin/finance/refunds" params={params} />
    </>
  );
}

// ───────────────────────── payouts ─────────────────────────

const PAYOUT_TABS: { value: string; label: MessageKey; count: string | null }[] = [
  { value: "open", label: "admin.money.tabOpen", count: "open" },
  { value: "initiated", label: "admin.status.initiated", count: "initiated" },
  { value: "recommended", label: "admin.status.recommended", count: "recommended" },
  { value: "approved", label: "admin.status.approved", count: "approved" },
  { value: "sent_back", label: "admin.status.sent_back", count: "sent_back" },
  { value: "paid", label: "admin.status.paid", count: "paid" },
  { value: "cancelled", label: "admin.status.cancelled", count: "cancelled" },
  { value: "all", label: "admin.common.all", count: null },
];

export function LivePayouts({ page, i18n, params, canManage }: { page: Page<MoneyPayoutRow> & { counts: Record<string, number> }; i18n: I18n; params: Params; canManage: boolean }) {
  const { t, format } = i18n;
  const { word } = helpers(i18n);
  const total = Object.entries(page.counts).filter(([key]) => key !== "open").reduce((sum, [, n]) => sum + n, 0);
  const columns: Column<MoneyPayoutRow>[] = [
    { key: "code", header: t("admin.money.payoutCode"), cell: (row) => <span className="font-mono text-small">{row.code}</span> },
    { key: "host", header: t("admin.common.host"), cell: (row) => <span>{row.host.displayName}{row.host.locked ? <span className="block text-caption text-danger">{t("admin.money.hostLocked")}</span> : null}</span> },
    { key: "run", header: t("admin.money.runDate"), cell: (row) => format.date(row.runDate, "dayMonth"), sort: "runDate", className: "whitespace-nowrap" },
    { key: "account", header: t("admin.finance.account"), cell: (row) => (row.method ? `${word("admin.money.methodKind", row.method.kind)} ·· ${row.method.last4}` : <span className="text-warning">{t("admin.money.noMethod")}</span>), desktopOnly: true },
    { key: "bookings", header: t("admin.nav.reservations"), cell: (row) => <span title={row.bookingCodes.join(", ")}>{format.number(row.earningsCount)}</span>, desktopOnly: true },
    { key: "amount", header: t("admin.common.amount"), cell: (row) => format.money(row.amount), sort: "amount", align: "right", className: "whitespace-nowrap" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.nav.payouts")}
        description={t("admin.money.payoutsHelp")}
        actions={
          canManage ? (
            <ActionButton action={runPayoutsAction} label={t("admin.money.runNow")} confirmTitle={t("admin.money.runNowTitle")} confirmBody={t("admin.money.runNowBody")} reason="none" variant="primary" icon={<Play className="size-4" aria-hidden="true" />} successMessage={t("admin.money.runDone")} />
          ) : null
        }
      />
      <FilterTabs pathname="/admin/finance/payouts" params={params} name="status" options={PAYOUT_TABS.map((tab) => ({ value: tab.value, label: t(tab.label), count: tab.count ? page.counts[tab.count] ?? 0 : total }))} />
      <ListToolbar placeholder={t("admin.money.searchPayouts")} dateRange />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/finance/payouts/${row.id}`} pathname="/admin/finance/payouts" params={params} />
    </>
  );
}

/** The dialog for one payout step: pay asks for the reference; send back and cancel need a note. */
function stepDialog(p: MoneyPayout, step: PayoutAction, i18n: I18n): ReactNode {
  const { t, format } = i18n;
  const label = t(`admin.money.step.${step}` as MessageKey);
  return (
    <FormDialog
      key={step}
      action={payoutStepAction.bind(null, p.id, step)}
      label={label}
      title={t(`admin.money.stepTitle.${step}` as MessageKey, { code: p.code, amount: format.money(p.amount), host: p.host.displayName })}
      description={t(`admin.money.stepHelp.${step}` as MessageKey)}
      fields={step === "pay" ? [{ name: "reference", label: t("admin.finance.reference"), type: "text", required: true, helper: t("admin.money.referenceRule") }] : []}
      reason={step === "send_back" || step === "cancel" ? "required" : "optional"}
      variant={step === "cancel" ? "danger" : step === "send_back" ? "secondary" : "primary"}
      icon={step === "pay" ? <Banknote className="size-4" aria-hidden="true" /> : undefined}
      successMessage={t("admin.money.stepDone")}
    />
  );
}

export function LivePayout({ payout: p, i18n, canManage }: { payout: MoneyPayout; i18n: I18n; canManage: boolean }) {
  const { t, format } = i18n;
  const { when, word, person } = helpers(i18n);
  const steps: PayoutAction[] = canManage ? p.actions : [];
  return (
    <>
      <PageHeader
        back={{ href: "/admin/finance/payouts", label: t("admin.nav.payouts") }}
        title={p.code}
        description={`${p.host.displayName} · ${format.money(p.amount)}`}
        actions={
          <>
            <StatusBadge status={p.status} />
            {steps.map((step) => stepDialog(p, step, i18n))}
          </>
        }
      />
      {p.blockedBy.length || p.host.locked || !p.method ? (
        <div className="mb-6 grid gap-2">
          {p.blockedBy.map((why) => (
            <p key={why} className="rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{word("admin.money.blocked", why)}</p>
          ))}
          {p.host.locked && !p.blockedBy.includes("host_locked") ? <p className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.money.blocked.host_locked")}</p> : null}
          {!p.method ? <p className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.money.noMethodHelp")}</p> : null}
        </div>
      ) : null}
      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          <Panel title={t("admin.money.payout")}>
            <DetailList
              items={[
                { label: t("admin.common.amount"), value: <span className="text-h3">{format.money(p.amount)}</span> },
                { label: t("admin.money.runDate"), value: format.date(p.runDate, "long") },
                { label: t("admin.common.host"), value: <span className="grid gap-0.5">{person(p.host)}{p.host.email ? <span className="text-small text-ink-secondary">{p.host.email}</span> : null}{p.host.phone ? <span className="text-small text-ink-secondary">{p.host.phone}</span> : null}</span> },
                { label: t("admin.finance.account"), value: p.method ? `${word("admin.money.methodKind", p.method.kind)} · ${p.method.label} ·· ${p.method.last4}` : "—" },
                { label: t("admin.money.recommendedBy"), value: person(p.recommendedBy) },
                { label: t("admin.money.approvedBy"), value: person(p.approvedBy) },
                ...(p.paidAt ? [{ label: t("admin.money.paidAt"), value: when(p.paidAt) }, { label: t("admin.finance.reference"), value: p.paidReference ?? "—" }, { label: t("admin.money.paidBy"), value: person(p.paidBy) }] : []),
                ...(p.note ? [{ label: t("admin.money.note"), value: p.note }] : []),
              ]}
            />
          </Panel>
          <Panel title={t("admin.money.earnings")} description={t("admin.money.earningsHelp")} flush>
            {p.earnings.length === 0 ? <EmptyState title={t("admin.money.noEarnings")} /> : (
              <ul className="divide-y divide-border">
                {p.earnings.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-small">
                    <span>
                      {e.booking ? <TextLink href={`/admin/reservations/${e.booking.id}`}>{e.booking.code}</TextLink> : "—"}
                      {e.booking ? <span className="ml-2 text-caption text-ink-subtle">{format.date(e.booking.checkIn, "dayMonth")} – {format.date(e.booking.checkOut, "dayMonthYear")}</span> : null}
                    </span>
                    <span className="text-caption text-ink-subtle">{format.money(e.gross)} − {format.money(e.commission)}</span>
                    <span className="font-semibold tabular-nums">{format.money(e.net)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title={t("admin.bookings.history")} flush>
          <ol className="divide-y divide-border">
            {p.history.map((h, index) => (
              <li key={`${h.at}-${index}`} className="grid gap-1 px-5 py-3 text-small">
                <span className="flex flex-wrap items-center gap-1.5">
                  {h.from ? <><StatusBadge status={h.from} /><span aria-hidden="true">→</span></> : null}
                  <StatusBadge status={h.to} />
                </span>
                <span className="text-caption text-ink-subtle">{h.by?.displayName ?? t("admin.bookings.role.system")} · {when(h.at)}</span>
                {h.note ? <span className="text-caption text-ink-secondary">{h.note}</span> : null}
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  );
}
