import "server-only";

/*
 * File: services/stayverz/money.ts — the admin console's Finance area on the Stayverz API (web Sprint 6).
 *
 * Why: the finance overview, every money movement, refunds and host payouts move from sample data to the real API.
 * The live screens show the API's own words (payout steps initiated → recommended → approved → paid, refunds that
 * need a hand …), so this adapter has its own types instead of squeezing them into the sample-data contract.
 *
 * API endpoints used (API Sprint 50 for the reads; the actions are older routes):
 *   GET  /v1/admin/finance/overview                 totals, payouts by state, 12 months, money settings
 *   GET  /v1/admin/finance/transactions             payments + refunds + payouts (search, kind, status, dates, sort)
 *   GET  /v1/admin/finance/transactions/:ref        one movement in full (payment-<id> | refund-<id> | payout-<id>)
 *   GET  /v1/admin/finance/refunds                  refunds with names; status = one status or "open"; counts
 *   GET  /v1/admin/finance/payouts                  payouts with host, method, bookings; status or "open"; counts
 *   GET  /v1/admin/finance/payouts/:id              one payout with earnings, history and the next actions for you
 *   POST /v1/admin/refunds/:id/retry                try a failed refund again at the gateway
 *   POST /v1/admin/refunds/:id/complete             { reference, note? } refund sent by hand
 *   POST /v1/admin/payouts/run                      run the daily payout run now
 *   POST /v1/admin/payouts/:id/recommend|approve    { note? }
 *   POST /v1/admin/payouts/:id/send-back|cancel     { note }
 *   POST /v1/admin/payouts/:id/pay                  { reference, note? }
 * Money: paisa → taka.
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { ListQuery, MonthlyRevenue, Page } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull, taka, type Json } from "./parse";

type Ref = { id: string; displayName: string } | null;
const ref = (value: unknown): Ref => {
  const v = obj(value);
  return v.id ? { id: str(v.id), displayName: str(v.displayName) } : null;
};
const counts = (value: unknown) => Object.fromEntries(Object.entries(obj(value)).map(([key, count]) => [key, num(count)]));
const enc = encodeURIComponent;

/** Query string shared by the three lists (each API list uses what it knows). */
function toQuery(query: ListQuery & { kind?: string }): Record<string, string | number> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.status) q.status = query.status;
  if (query.kind) q.kind = query.kind;
  if (query.hostId) q.hostId = query.hostId;
  if (query.from) q.from = query.from;
  if (query.to) q.to = query.to;
  if (query.sort) q.sort = query.sort;
  if (query.dir) q.dir = query.dir;
  return q;
}

/** Turns a 404 / 400 into null (the page shows "not found"). */
async function orNull<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

// ───────────────────────── overview ─────────────────────────

export interface MoneyOverview {
  moneyIn: number;
  refunded: number;
  refundsOpen: number;
  refundsNeedingHand: number;
  commission: number;
  serviceFees: number;
  platformRevenue: number;
  chargesKept: number;
  payoutsOpen: { count: number; amount: number };
  payoutsPaid: { count: number; amount: number };
  payoutsCancelled: { count: number; amount: number };
  waitingAvailable: { amount: number; hosts: number };
  waitingPending: { amount: number; hosts: number };
  monthly: MonthlyRevenue[];
  settings: { hostCommissionRate: number; guestServiceFeeRate: number; minPayout: number; payoutApproval: boolean; fourEyes: boolean };
}

const countAmount = (value: unknown) => ({ count: num(obj(value).count), amount: taka(obj(value).amountPaisa) });

export async function moneyOverview(): Promise<MoneyOverview> {
  const o = obj(await apiRequest("/v1/admin/finance/overview"));
  const payouts = obj(o.payouts);
  const waiting = obj(o.waiting);
  const settings = obj(o.settings);
  const wait = (value: unknown) => ({ amount: taka(obj(value).amountPaisa), hosts: num(obj(value).hosts) });
  return {
    moneyIn: taka(o.moneyInPaisa),
    refunded: taka(o.refundedPaisa),
    refundsOpen: taka(o.refundsOpenPaisa),
    refundsNeedingHand: num(o.refundsNeedingHand),
    commission: taka(o.commissionPaisa),
    serviceFees: taka(o.serviceFeesPaisa),
    platformRevenue: taka(o.platformRevenuePaisa),
    chargesKept: taka(o.chargesKeptPaisa),
    payoutsOpen: countAmount(payouts.open),
    payoutsPaid: countAmount(payouts.paid),
    payoutsCancelled: countAmount(payouts.cancelled),
    waitingAvailable: wait(waiting.available),
    waitingPending: wait(waiting.pending),
    // the chart's "month" is YYYY-MM; gross = money in, commission and refunds in taka
    monthly: list(o.monthly).map((row) => {
      const m = obj(row);
      return { month: str(m.month), gross: taka(m.grossPaisa), commission: taka(m.commissionPaisa), refunds: taka(m.refundsPaisa) };
    }),
    settings: {
      hostCommissionRate: num(settings.hostCommissionBp) / 10_000,
      guestServiceFeeRate: num(settings.guestServiceFeeBp) / 10_000,
      minPayout: taka(settings.minPayoutPaisa),
      payoutApproval: bool(settings.payoutApproval),
      fourEyes: bool(settings.fourEyes),
    },
  };
}

// ───────────────────────── every movement ─────────────────────────

export interface MoneyMovement {
  ref: string;
  kind: "payment" | "refund" | "payout";
  direction: "in" | "out";
  reference: string | null;
  status: string;
  detail: string | null;
  provider: string | null;
  method: string | null;
  amount: number;
  booking: { id: string; code: string } | null;
  host: Ref;
  guest: Ref;
  at: string;
}

function toMovement(row: unknown): MoneyMovement {
  const m = obj(row);
  const booking = m.booking ? obj(m.booking) : null;
  const kind = str(m.kind) as MoneyMovement["kind"];
  return {
    ref: str(m.ref), kind, direction: str(m.direction) === "in" ? "in" : "out", reference: strOrNull(m.reference), status: str(m.status), detail: strOrNull(m.detail),
    provider: strOrNull(m.provider), method: strOrNull(m.method), amount: taka(m.amountPaisa),
    booking: booking ? { id: str(booking.id), code: str(booking.code) } : null, host: ref(m.host), guest: ref(m.guest), at: str(m.at),
  };
}

export async function moneyTransactions(query: ListQuery & { kind?: string }): Promise<Page<MoneyMovement>> {
  const body = obj(await apiRequest("/v1/admin/finance/transactions", { query: toQuery(query) }));
  return { items: list(body.items).map(toMovement), total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize) };
}

export interface MoneyMovementDetail extends MoneyMovement {
  payment: {
    purpose: string; bookingAmount: number; surcharge: number; gatewayFee: number | null; refunded: number; providerRef: string | null; providerTxnId: string | null;
    failureReason: string | null; createdAt: string; succeededAt: string | null; recordedBy: Ref; charge: { currency: string; amountMinor: number } | null;
    refunds: { ref: string; status: string; reason: string; amount: number; at: string }[];
  } | null;
  refund: { reason: string; hostShare: number; feeShare: number; attempts: number; lastError: string | null; note: string | null; paymentRef: string; createdAt: string; completedAt: string | null; completedBy: Ref } | null;
  payout: MoneyPayout | null;
}

export async function moneyTransaction(reference: string): Promise<MoneyMovementDetail | null> {
  return orNull(async () => {
    const raw = obj(await apiRequest(`/v1/admin/finance/transactions/${enc(reference)}`));
    const p = raw.payment ? obj(raw.payment) : null;
    const r = raw.refund ? obj(raw.refund) : null;
    return {
      ...toMovement(raw),
      payment: p
        ? {
            purpose: str(p.purpose), bookingAmount: taka(p.bookingAmountPaisa), surcharge: taka(p.surchargePaisa), gatewayFee: p.gatewayFeePaisa == null ? null : taka(p.gatewayFeePaisa),
            refunded: taka(p.refundedPaisa), providerRef: strOrNull(p.providerRef), providerTxnId: strOrNull(p.providerTxnId), failureReason: strOrNull(p.failureReason),
            createdAt: str(p.createdAt), succeededAt: strOrNull(p.succeededAt), recordedBy: ref(p.recordedBy),
            charge: p.charge ? { currency: str(obj(p.charge).currency), amountMinor: num(obj(p.charge).amountMinor) } : null,
            refunds: list(p.refunds).map((item) => {
              const x = obj(item);
              return { ref: str(x.ref), status: str(x.status), reason: str(x.reason), amount: taka(x.amountPaisa), at: str(x.at) };
            }),
          }
        : null,
      refund: r
        ? {
            reason: str(r.reason), hostShare: taka(r.hostSharePaisa), feeShare: taka(r.feeSharePaisa), attempts: num(r.attempts), lastError: strOrNull(r.lastError), note: strOrNull(r.note),
            paymentRef: str(r.paymentRef), createdAt: str(r.createdAt), completedAt: strOrNull(r.completedAt), completedBy: ref(r.completedBy),
          }
        : null,
      payout: raw.payout ? toPayout(obj(raw.payout)) : null,
    };
  });
}

// ───────────────────────── refunds ─────────────────────────

export interface MoneyRefund {
  id: string;
  bookingId: string;
  bookingCode: string;
  reason: string;
  status: string;
  amount: number;
  bookingTotal: number;
  provider: string;
  method: string | null;
  providerRef: string | null;
  attempts: number;
  lastError: string | null;
  note: string | null;
  guest: Ref;
  host: Ref;
  completedBy: Ref;
  createdAt: string;
  completedAt: string | null;
  canRetry: boolean;
  canComplete: boolean;
}

export async function moneyRefunds(query: ListQuery): Promise<Page<MoneyRefund> & { counts: Record<string, number> }> {
  const body = obj(await apiRequest("/v1/admin/finance/refunds", { query: toQuery(query) }));
  return {
    items: list(body.items).map((row) => {
      const r = obj(row);
      return {
        id: str(r.id), bookingId: str(r.bookingId), bookingCode: str(r.bookingCode), reason: str(r.reason), status: str(r.status), amount: taka(r.amountPaisa),
        bookingTotal: taka(r.bookingTotalPaisa), provider: str(r.provider), method: strOrNull(r.method), providerRef: strOrNull(r.providerRef), attempts: num(r.attempts),
        lastError: strOrNull(r.lastError), note: strOrNull(r.note), guest: ref(r.guest), host: ref(r.host), completedBy: ref(r.completedBy),
        createdAt: str(r.createdAt), completedAt: strOrNull(r.completedAt), canRetry: bool(r.canRetry), canComplete: bool(r.canComplete),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize), counts: counts(body.counts),
  };
}

export async function retryRefund(id: string): Promise<void> {
  await apiRequest(`/v1/admin/refunds/${enc(id)}/retry`, { method: "POST" });
}

export async function completeRefund(id: string, reference: string, note?: string): Promise<void> {
  await apiRequest(`/v1/admin/refunds/${enc(id)}/complete`, { method: "POST", body: { reference, ...(note ? { note } : {}) } });
}

// ───────────────────────── payouts ─────────────────────────

export type PayoutAction = "recommend" | "approve" | "send_back" | "pay" | "cancel";

export interface MoneyPayoutRow {
  id: string;
  code: string;
  status: string;
  amount: number;
  runDate: IsoDate;
  host: { id: string; displayName: string; locked: boolean };
  method: { kind: string; label: string; last4: string } | null;
  earningsCount: number;
  bookingCodes: string[];
  paidReference: string | null;
  paidAt: string | null;
  createdAt: string;
}

const method = (value: unknown) => (value ? { kind: str(obj(value).kind), label: str(obj(value).label), last4: str(obj(value).last4) } : null);

export async function moneyPayouts(query: ListQuery): Promise<Page<MoneyPayoutRow> & { counts: Record<string, number> }> {
  const body = obj(await apiRequest("/v1/admin/finance/payouts", { query: toQuery(query) }));
  return {
    items: list(body.items).map((row) => {
      const p = obj(row);
      const host = obj(p.host);
      return {
        id: str(p.id), code: str(p.code), status: str(p.status), amount: taka(p.amountPaisa), runDate: str(p.runDate) as IsoDate,
        host: { id: str(host.id), displayName: str(host.displayName), locked: bool(host.locked) }, method: method(p.method),
        earningsCount: num(p.earningsCount), bookingCodes: list(p.bookingCodes).map((c) => str(c)), paidReference: strOrNull(p.paidReference),
        paidAt: strOrNull(p.paidAt), createdAt: str(p.createdAt),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize), counts: counts(body.counts),
  };
}

export interface MoneyPayout {
  id: string;
  code: string;
  status: string;
  amount: number;
  runDate: IsoDate;
  host: { id: string; displayName: string; email: string | null; phone: string | null; locked: boolean };
  method: { kind: string; label: string; last4: string } | null;
  initiatedBy: Ref;
  recommendedBy: Ref;
  approvedBy: Ref;
  paidBy: Ref;
  paidReference: string | null;
  paidAt: string | null;
  note: string | null;
  createdAt: string;
  earnings: { id: string; status: string; gross: number; commission: number; net: number; dueAt: string; booking: { id: string; code: string; checkIn: IsoDate; checkOut: IsoDate } | null }[];
  history: { from: string | null; to: string; by: Ref; note: string | null; at: string }[];
  actions: PayoutAction[];
  blockedBy: string[];
}

function toPayout(p: Json): MoneyPayout {
  const host = obj(p.host);
  return {
    id: str(p.id), code: str(p.code), status: str(p.status), amount: taka(p.amountPaisa), runDate: str(p.runDate) as IsoDate,
    host: { id: str(host.id), displayName: str(host.displayName), email: strOrNull(host.email), phone: strOrNull(host.phone), locked: bool(host.locked) },
    method: method(p.method), initiatedBy: ref(p.initiatedBy), recommendedBy: ref(p.recommendedBy), approvedBy: ref(p.approvedBy), paidBy: ref(p.paidBy),
    paidReference: strOrNull(p.paidReference), paidAt: strOrNull(p.paidAt), note: strOrNull(p.note), createdAt: str(p.createdAt),
    earnings: list(p.earnings).map((item) => {
      const e = obj(item);
      const b = e.booking ? obj(e.booking) : null;
      return {
        id: str(e.id), status: str(e.status), gross: taka(e.grossPaisa), commission: taka(e.commissionPaisa), net: taka(e.netPaisa), dueAt: str(e.dueAt),
        booking: b ? { id: str(b.id), code: str(b.code), checkIn: str(b.checkIn) as IsoDate, checkOut: str(b.checkOut) as IsoDate } : null,
      };
    }),
    history: list(p.history).map((item) => {
      const h = obj(item);
      return { from: strOrNull(h.from), to: str(h.to), by: ref(h.by), note: strOrNull(h.note), at: str(h.at) };
    }),
    actions: list(p.actions).map((a) => str(a) as PayoutAction),
    blockedBy: list(p.blockedBy).map((b) => str(b)),
  };
}

export async function moneyPayout(id: string): Promise<MoneyPayout | null> {
  return orNull(async () => toPayout(obj(await apiRequest(`/v1/admin/finance/payouts/${enc(id)}`))));
}

/** Runs the daily payout run now; answers how many payouts were started. */
export async function runPayouts(): Promise<number> {
  // { runDate, madeAvailable, payouts: [codes of the payouts started] }
  const body = obj(await apiRequest("/v1/admin/payouts/run", { method: "POST" }));
  return list(body.payouts).length;
}

/** One step of the payout flow. send_back and cancel need a note; pay needs the bank / bKash reference. */
export async function payoutStep(id: string, action: PayoutAction, input: { note?: string; reference?: string }): Promise<void> {
  const path = action === "send_back" ? "send-back" : action;
  const body = action === "pay" ? { reference: input.reference, ...(input.note ? { note: input.note } : {}) } : input.note ? { note: input.note } : {};
  await apiRequest(`/v1/admin/payouts/${enc(id)}/${path}`, { method: "POST", body });
}
