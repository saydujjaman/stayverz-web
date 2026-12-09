import "server-only";

import { ApiError } from "@/lib/api/errors";
import { toCsv } from "@/lib/admin/format";
import { addDays, type IsoDate } from "@/lib/dates/iso-date";
import * as ops from "@/mocks/admin/ops-seed";
import * as db from "@/mocks/admin/seed";
import { loadSnapshot, restoreArray, restoreMap, restoreObject, saveSnapshot } from "@/mocks/persist";
import { siteConfig } from "@/config/site";
import type { AdminReservation, AdminUser, AuditActor, AuditTargetType, ListQuery, MutationContext, Transaction } from "@/types/admin";
import type { AdminReport, ApprovalAction, ApprovalEvent, ApprovalRequest, Claim, ClaimDetail, PayoutHold, Referral, ReferralCode, ReferralRule, ReferralStatus, Wallet, WalletEntryKind } from "@/types/admin-ops";
import type { AdminOpsService } from "../admin-ops-contract";
import { diff, inRange, matchesText, nextMockId, oneIn, paginate, record } from "./admin";

/*
 * Admin operations on development data. Rules the backend must repeat:
 * separation of duties (nobody acts on a request they initiated), one action
 * per person per request, role per step, amount thresholds fixed at creation,
 * mandatory comments, and no record ever deleted (history is append-only).
 * Nothing here moves money: "close" stores the reference the accountant typed.
 */

const holds: PayoutHold[] = [];
/** userId → referral code; generated once and never changed. */
const referralCodes = new Map<string, { code: string; createdAt: string }>();
const SNAPSHOT = "admin-ops";
const snapshot = () => ({
  processes: ops.processes, approvals: ops.approvals, claims: ops.claims, rules: ops.rules, referrals: ops.referrals,
  wallets: ops.wallets, loyalty: ops.loyalty, giftCards: ops.giftCards, categories: ops.categories, providers: ops.providers, services: ops.services, holds, referralCodes,
});
(() => {
  const saved = loadSnapshot(SNAPSHOT);
  if (!saved) return;
  restoreArray(ops.processes, saved.processes);
  restoreArray(ops.approvals, saved.approvals);
  restoreArray(ops.claims, saved.claims);
  restoreArray(ops.rules, saved.rules);
  restoreArray(ops.referrals, saved.referrals);
  restoreArray(ops.wallets, saved.wallets);
  restoreObject(ops.loyalty, saved.loyalty);
  restoreArray(ops.giftCards, saved.giftCards);
  restoreArray(ops.categories, saved.categories);
  restoreArray(ops.providers, saved.providers);
  restoreArray(ops.services, saved.services);
  restoreArray(holds, saved.holds);
  restoreMap(referralCodes, saved.referralCodes);
})();
const persist = () => saveSnapshot(SNAPSHOT, snapshot);
upgradeReferrals();

const now = () => new Date().toISOString();
const MIN_PAYOUT = 500;

function notFound(): never {
  throw new ApiError("not_found", "", 404);
}
function forbidden(message: string): never {
  throw new ApiError("forbidden", message, 403);
}
function invalid(field: string, message: string): never {
  throw new ApiError("validation", message, 422, { [field]: message });
}
function find<T extends { id: string }>(items: T[], id: string): T {
  return items.find((item) => item.id === id) ?? notFound();
}

/** Audit entry plus snapshot save. */
function log(ctx: MutationContext, action: string, type: AuditTargetType, id: string, label: string, options: Parameters<typeof record>[3] = {}) {
  record(ctx, action, { type, id, label }, options);
  persist();
}

/** A refused attempt is logged too (separation of duties, wrong role), then reported to the caller. */
function refuse(ctx: MutationContext, action: string, request: ApprovalRequest, message: string): never {
  record(ctx, action, { type: "approval", id: request.id, label: request.code }, { outcome: "denied", sensitive: true });
  forbidden(message);
}

const event = (actor: ApprovalEvent["actor"], action: ApprovalEvent["action"], stepName: string | null, comment: string): ApprovalEvent => ({ id: nextMockId("ape"), at: now(), actor, action, stepName, comment });

// ---------------------------------------------------------------- ledger helpers (no money moves)

function ledger(type: Transaction["type"], amount: number, host: { id: string; name: string }, reference: string, extra: Partial<Transaction> = {}): void {
  db.transactions.unshift({
    id: nextMockId("txn"),
    reference,
    type,
    status: "succeeded",
    method: "bank",
    amount,
    commission: 0,
    net: amount,
    reservationId: null,
    reservationCode: null,
    hostId: host.id,
    hostName: host.name,
    guestId: null,
    guestName: null,
    createdAt: now(),
    ...extra,
  });
}

/** When an approval finishes, its subject record follows (payout paid, refund processed, ledger lines). */
function settle(request: ApprovalRequest, ctx: MutationContext): void {
  const payout = request.subjectId ? db.payouts.find((item) => item.id === request.subjectId) : undefined;
  if (request.process === "host_payout" && payout) {
    payout.status = "completed";
    payout.paidAt = now();
    ledger("payout", -payout.amount, { id: payout.hostId, name: payout.hostName }, request.payment?.reference ?? request.code, { method: request.payment?.method ?? payout.method });
  } else if (request.process === "refund") {
    const refund = request.subjectId ? db.refunds.find((item) => item.id === request.subjectId) : undefined;
    if (refund) refund.status = "processed";
  } else if (request.process === "damage_payout") {
    const item = ops.claims.find((entry) => entry.decision?.approvalId === request.id);
    ledger("claim_payout", request.amount, request.payee, request.payment?.reference ?? request.code);
    if (item) {
      item.status = "closed";
      item.history.push(event(ctx.actor, "closed", null, `Fund payment recorded (${request.code})`));
    }
  } else if (request.process === "adjustment") {
    ledger("adjustment", request.amount, request.payee, request.code);
  }
}

// ---------------------------------------------------------------- approvals

function stepsFor(processId: ApprovalRequest["process"], amount: number) {
  const process = ops.processes.find((item) => item.id === processId) ?? notFound();
  if (!process.enabled) invalid("process", "This approval process is turned off.");
  return process.steps.filter((step) => amount >= step.minAmount);
}

function payeeOf(id: string) {
  const user = db.users.find((item) => item.id === id) ?? invalid("payeeId", "Choose an existing host or guest.");
  return { id: user.id, name: user.name };
}

// ------------------------------------------------------------------ referral engine

/** Older stores used vested/void; new fields default. Runs on every start (idempotent). */
function upgradeReferrals(): void {
  let changed = false;
  for (const item of ops.referrals as (Omit<Referral, "status"> & { status: string })[]) {
    if (item.status === "vested" || item.status === "void") {
      item.status = item.status === "vested" ? "credited" : "rejected";
      changed = true;
    }
    if (!("history" in item)) {
      Object.assign(item, { bookingId: null, bookingCode: null, creditedAt: item.status === "credited" ? item.createdAt : null, adjustments: 0, history: [{ at: item.createdAt, status: "pending", by: "system", note: "Attributed at registration" }] });
      changed = true;
    }
  }
  for (const rule of ops.rules) {
    if (rule.minBooking === undefined) {
      Object.assign(rule, { minBooking: 0, campaignStart: null, campaignEnd: null, maxRewardsPerReferrer: 0, rewardExpiryDays: 365 });
      changed = true;
    }
  }
  if (changed) persist();
}

const SYSTEM: AuditActor = { id: "system", name: "Stayverz (automatic)", role: "super_admin" };

/** Stable code: first name plus four characters derived from the account id. */
function codeOf(user: AdminUser): string {
  const saved = referralCodes.get(user.id);
  if (saved) return saved.code;
  const base = (user.name.split(" ")[0] ?? "USER").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "USER";
  let hash = 0;
  for (const char of user.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  let code = `${base}${hash.toString(36).toUpperCase().slice(-4).padStart(4, "0")}`;
  while ([...referralCodes.values()].some((item) => item.code === code)) code = `${base}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  referralCodes.set(user.id, { code, createdAt: new Date().toISOString() });
  return code;
}

function codeRecord(user: AdminUser): ReferralCode {
  const code = codeOf(user);
  const mine = ops.referrals.filter((item) => item.referrer.id === user.id);
  return {
    userId: user.id,
    name: user.name,
    role: user.role === "co_host" ? "co_host" : user.role === "host" ? "host" : "guest",
    code,
    url: `${siteConfig.url}/r/${code}`,
    createdAt: referralCodes.get(user.id)!.createdAt,
    referred: mine.length,
    credited: mine.filter((item) => item.status === "credited").length,
    earned: mine.reduce((sum, item) => sum + (item.status === "credited" ? item.referrerReward : 0) + (item.adjustments ?? 0), 0),
  };
}

function ruleFor(item: Referral): ReferralRule | undefined {
  return ops.rules.find((rule) => rule.direction === item.direction);
}

function rewardAmount(spec: ReferralRule["referrer"], reservation: AdminReservation, cap: number): number {
  const raw = spec.type === "fixed" || spec.type === "points" ? spec.value : spec.type === "pct_booking" ? (reservation.total * spec.value) / 100 : (reservation.commission * spec.value) / 100;
  const amount = Math.max(0, Math.round(raw));
  return cap > 0 ? Math.min(cap, amount) : amount;
}

function addEvent(item: Referral, status: ReferralStatus, by: string, note: string) {
  item.status = status;
  item.history = [...(item.history ?? []), { at: now(), status, by, note }];
}

function creditWallets(item: Referral, rule: ReferralRule | undefined, note: string) {
  const expiresAt = rule?.rewardExpiryDays ? addDays(db.TODAY, rule.rewardExpiryDays) : null;
  if (item.referrerReward > 0) {
    const wallet = walletOf(item.referrer.id);
    wallet.entries.unshift({ id: nextMockId("we"), kind: "referral", amount: item.referrerReward, at: now(), expiresAt, note: `${note} (${item.code})` });
    wallet.balances.referral += item.referrerReward;
  }
  if (item.refereeReward > 0) {
    const wallet = walletOf(item.referee.id);
    wallet.entries.unshift({ id: nextMockId("we"), kind: "referral", amount: item.refereeReward, at: now(), expiresAt, note: `Welcome reward (${item.code})` });
    wallet.balances.referral += item.refereeReward;
  }
  item.creditedAt = now();
}

/**
 * Booking-paid hook: the referred user's first paid booking that meets the rule
 * rewards the referrer exactly once. Fraud signals send it to the review queue.
 */
export async function rewardReferralForBooking(reservation: AdminReservation, ctx: MutationContext): Promise<void> {
  const item = ops.referrals.find((entry) => (entry.referee.id === reservation.guestId || entry.referee.id === reservation.hostId) && (entry.status === "pending" || entry.status === "flagged") && !entry.bookingId);
  if (!item) return;
  const rule = ruleFor(item);
  const reasons: string[] = [];
  if (!rule?.enabled) reasons.push("rule disabled");
  if (rule?.minBooking && reservation.total < rule.minBooking) reasons.push(`booking below ${rule.minBooking} BDT`);
  const made = item.createdAt.slice(0, 10);
  if (rule?.campaignStart && made < rule.campaignStart) reasons.push("referral before the campaign");
  if (rule?.campaignEnd && made > rule.campaignEnd) reasons.push("referral after the campaign");
  if (rule?.validityDays && addDays(made as IsoDate, rule.validityDays) < db.TODAY) reasons.push("referral expired");
  if (rule?.maxRewardsPerReferrer && ops.referrals.filter((entry) => entry.referrer.id === item.referrer.id && entry.status === "credited").length >= rule.maxRewardsPerReferrer) reasons.push("referrer reached the reward limit");
  if (reasons.length) return; // Not eligible: stays pending; a later eligible booking can still qualify.
  item.bookingId = reservation.id;
  item.bookingCode = reservation.code;
  item.bookingsCounted = 1;
  item.referrerReward = rule ? rewardAmount(rule.referrer, reservation, rule.capPerReferee) : 0;
  item.refereeReward = rule ? rewardAmount(rule.referee, reservation, rule.capPerReferee) : 0;
  const auto = { actor: SYSTEM, reason: `Paid booking ${reservation.code} (recorded by ${ctx.actor.name})` };
  if (item.flags.length > 0) {
    addEvent(item, "flagged", "system", `Paid booking ${reservation.code}; held for fraud review`);
    log(auto, "referral.held_for_review", "referral", item.id, item.code, { changes: [{ field: "status", from: "pending", to: "flagged" }] });
    return;
  }
  addEvent(item, "approved", "system", `Paid booking ${reservation.code}`);
  creditWallets(item, rule, "Referral reward");
  addEvent(item, "credited", "system", `${item.referrerReward} BDT to ${item.referrer.name}`);
  log(auto, "referral.credited", "referral", item.id, item.code, { sensitive: true, changes: [{ field: "status", from: "pending", to: "credited" }, { field: "referrerReward", from: "0", to: String(item.referrerReward) }] });
}

function nextCode(): string {
  const max = ops.approvals.reduce((top, item) => Math.max(top, Number(item.code.replace(/\D/g, "")) || 0), 2400);
  return `APR-${max + 1}`;
}

function filterApprovals(query: ListQuery) {
  return ops.approvals.filter(
    (item) => oneIn(query.status, item.status) && oneIn(query.type, item.process) && matchesText(query, item.code, item.title, item.payee.name, item.initiator.name) && inRange(query, item.createdAt),
  );
}

// ---------------------------------------------------------------- claims

function fundLimit(claim: Claim): number {
  return db.reservations.filter((item) => item.listingId === claim.listingId && item.status === "completed").reduce((total, item) => total + item.commission, 0);
}

function detail(claim: Claim): ClaimDetail {
  return structuredClone({ ...claim, fundLimit: fundLimit(claim) });
}

/** Lifecycle that the scheduler runs in production (DMG-04): no answer in 24 h escalates. */
function refreshClaim(claim: Claim): void {
  if (claim.status === "awaiting_guest" && claim.guestRespondBy < now()) {
    claim.status = "escalated";
    claim.guestResponse = "no_response";
    claim.history.push(event({ id: "system", name: "Stayverz scheduler" }, "send_back", null, "No guest response in 24 hours: escalated."));
  }
}

// ---------------------------------------------------------------- wallets

function walletOf(userId: string): Wallet {
  const existing = ops.wallets.find((item) => item.userId === userId);
  if (existing) return existing;
  const user = db.users.find((item) => item.id === userId) ?? invalid("userId", "Choose an existing user.");
  const wallet: Wallet = { userId, name: user.name, role: user.role, balances: { loyalty: 0, referral: 0, gift_card: 0, refund: 0, travel_credit: 0 }, entries: [] };
  ops.wallets.push(wallet);
  return wallet;
}

// ---------------------------------------------------------------- reports

const day = (value: string) => value.slice(0, 10);

function report(name: AdminReport, from: IsoDate | undefined, to: IsoDate | undefined): string {
  const within = (value: string) => (!from || day(value) >= from) && (!to || day(value) <= to);
  switch (name) {
    case "users":
      return toCsv(["id", "name", "email", "role", "status", "verification", "city", "joined"], db.users.filter((u) => within(u.joinedAt)).map((u) => [u.id, u.name, u.email, u.role, u.status, u.verification, u.city, day(u.joinedAt)]));
    case "listings":
      return toCsv(["id", "title", "host", "status", "visibility", "price", "updated"], db.listings.filter((l) => within(l.updatedAt)).map((l) => [l.id, l.title, l.hostName, l.status, l.visibility, l.nightlyPrice, day(l.updatedAt)]));
    case "reservations":
      return toCsv(["code", "listing", "host", "guest", "check_in", "check_out", "status", "payment", "total", "commission"], db.reservations.filter((r) => within(r.checkIn)).map((r) => [r.code, r.listingTitle, r.hostName, r.guestName, r.checkIn, r.checkOut, r.status, r.paymentStatus, r.total, r.commission]));
    case "revenue":
      return toCsv(["reference", "type", "status", "host", "amount", "commission", "net", "date"], db.transactions.filter((x) => within(x.createdAt)).map((x) => [x.reference, x.type, x.status, x.hostName, x.amount, x.commission, x.net, day(x.createdAt)]));
    case "payouts":
      return toCsv(["id", "host", "amount", "status", "scheduled", "paid"], db.payouts.filter((p) => within(p.scheduledFor)).map((p) => [p.id, p.hostName, p.amount, p.status, p.scheduledFor, p.paidAt ? day(p.paidAt) : ""]));
    case "refunds":
      return toCsv(["id", "reservation", "guest", "host", "amount", "status", "requested"], db.refunds.filter((r) => within(r.requestedAt)).map((r) => [r.id, r.reservationCode, r.guestName, r.hostName, r.amount, r.status, day(r.requestedAt)]));
    case "coupons":
      return toCsv(["code", "type", "value", "used", "limit", "total_discount", "booking_revenue", "active"], db.coupons.map((c) => [c.code, c.type, c.value, c.usedCount, c.usageLimit ?? "", c.totalDiscount, c.bookingRevenue, c.active ? "yes" : "no"]));
    case "referrals":
      return toCsv(["code", "direction", "referrer", "referee", "status", "bookings", "referrer_reward", "referee_reward", "flags", "created"], ops.referrals.filter((r) => within(r.createdAt)).map((r) => [r.code, r.direction, r.referrer.name, r.referee.name, r.status, r.bookingsCounted, r.referrerReward, r.refereeReward, r.flags.join(" "), day(r.createdAt)]));
    case "claims":
      return toCsv(["code", "kind", "reservation", "host", "guest", "requested", "approved", "status", "filed"], ops.claims.filter((c) => within(c.filedAt)).map((c) => [c.code, c.kind, c.reservationCode, c.host.name, c.guest.name, c.requestedAmount, c.decision?.approvedAmount ?? "", c.status, day(c.filedAt)]));
    case "support":
      return toCsv(["id", "subject", "status", "priority", "updated"], db.tickets.filter((t) => within(t.updatedAt)).map((t) => [t.id, t.subject, t.status, t.priority, day(t.updatedAt)]));
    case "approvals":
      return toCsv(["code", "process", "payee", "amount", "status", "initiator", "created", "payment_reference"], ops.approvals.filter((a) => within(a.createdAt)).map((a) => [a.code, a.process, a.payee.name, a.amount, a.status, a.initiator.name, day(a.createdAt), a.payment?.reference ?? ""]));
    case "admin_activity":
      return toCsv(["at", "actor", "action", "target", "reason", "sensitive", "outcome"], db.audit.filter((a) => within(a.at)).map((a) => [a.at, a.actor.name, a.action, `${a.targetType}:${a.targetLabel}`, a.reason, a.sensitive ? "yes" : "no", a.outcome ?? "success"]));
  }
}

// ---------------------------------------------------------------- service

export const mockAdminOpsService: AdminOpsService = {
  async overview(actor) {
    for (const item of ops.claims) refreshClaim(item);
    const open = ops.claims.filter((item) => !["approved", "partially_approved", "rejected", "closed"].includes(item.status));
    const pending = ops.approvals.filter((item) => item.status === "pending");
    return {
      pendingApprovals: pending.length,
      myPendingApprovals: pending.filter((item) => item.initiator.id !== actor.id && (item.steps[item.stepIndex]?.approverRole !== "super_admin" || actor.role === "super_admin")).length,
      openClaims: open.length,
      overdueClaims: open.filter((item) => item.decideBy < now()).length,
      flaggedReferrals: ops.referrals.filter((item) => item.status === "flagged").length,
      pendingProviders: ops.providers.filter((item) => item.status === "pending").length,
      pendingServices: ops.services.filter((item) => item.status === "pending").length,
      payoutHolds: holds.length,
    };
  },

  approvals: {
    async list(query) {
      return structuredClone(paginate(filterApprovals(query), query, "createdAt"));
    },
    async get(id) {
      const item = ops.approvals.find((entry) => entry.id === id);
      return item ? structuredClone(item) : null;
    },
    async create(input, ctx) {
      if (!Number.isFinite(input.amount) || input.amount <= 0) invalid("amount", "Enter an amount above zero.");
      if ((input.process === "host_payout" || input.process === "referral_cashout") && input.amount < MIN_PAYOUT) invalid("amount", `The minimum payout is ${MIN_PAYOUT} BDT.`);
      const payee = payeeOf(input.payeeId);
      if (input.process === "host_payout" && holds.some((hold) => hold.hostId === payee.id)) invalid("payeeId", "Payouts to this host are on hold.");
      if (input.subjectId && ops.approvals.some((item) => item.subjectId === input.subjectId && item.status !== "rejected")) invalid("subjectId", "This record already has an approval request.");
      if (input.process === "host_payout" && input.subjectId) {
        const payout = find(db.payouts, input.subjectId);
        if (payout.status !== "pending" && payout.status !== "failed") invalid("subjectId", "Only pending or failed payouts can be sent for approval.");
        payout.status = "processing";
      }
      const request: ApprovalRequest = {
        id: nextMockId("apr"),
        code: nextCode(),
        process: input.process,
        title: input.title,
        amount: Math.round(input.amount),
        payee,
        subjectId: input.subjectId,
        initiator: ctx.actor,
        createdAt: now(),
        status: "pending",
        steps: stepsFor(input.process, input.amount),
        stepIndex: 0,
        history: [event(ctx.actor, "initiated", null, ctx.reason)],
        payment: null,
      };
      ops.approvals.unshift(request);
      log(ctx, "approval.initiated", "approval", request.id, request.code, { sensitive: true, changes: [{ field: "amount", from: "—", to: String(request.amount) }] });
      return structuredClone(request);
    },
    async act(id, action, ctx) {
      const request = find(ops.approvals, id);
      if (request.status !== "pending") throw new ApiError("conflict", "This request is no longer waiting for approval.", 409);
      const step = request.steps[request.stepIndex] ?? notFound();
      if (request.initiator.id === ctx.actor.id) refuse(ctx, `approval.${action}`, request, "You started this request, so someone else must approve it.");
      if (step.approverRole === "super_admin" && ctx.actor.role !== "super_admin") refuse(ctx, `approval.${action}`, request, "This step needs a Super Admin.");
      if (!step.actions.includes(action)) invalid("action", "This step does not allow that action.");
      if (request.history.some((entry) => entry.actor.id === ctx.actor.id && (entry.action === "approve" || entry.action === "recommend"))) {
        refuse(ctx, `approval.${action}`, request, "You have already approved an earlier step of this request.");
      }
      request.history.push(event(ctx.actor, action, step.name, ctx.reason));
      if (action === "approve" || action === "recommend") {
        request.stepIndex += 1;
        if (request.stepIndex >= request.steps.length) {
          request.status = "approved";
          // Refunds and adjustments need no separate payment step.
          if (request.process === "refund" || request.process === "adjustment") {
            request.status = "closed";
            settle(request, ctx);
          }
        }
      } else if (action === "send_back") {
        request.status = "sent_back";
      } else {
        request.status = "rejected";
        const payout = request.subjectId ? db.payouts.find((item) => item.id === request.subjectId) : undefined;
        if (payout && payout.status === "processing") payout.status = "pending";
      }
      log(ctx, `approval.${action}`, "approval", request.id, request.code, { sensitive: true, changes: [{ field: "status", from: "pending", to: request.status }] });
      return structuredClone(request);
    },
    async resubmit(id, amount, ctx) {
      const request = find(ops.approvals, id);
      if (request.status !== "sent_back") throw new ApiError("conflict", "Only a request sent back can be resubmitted.", 409);
      if (request.initiator.id !== ctx.actor.id) forbidden("Only the person who started the request can resubmit it.");
      if (!Number.isFinite(amount) || amount <= 0) invalid("amount", "Enter an amount above zero.");
      const before = request.amount;
      request.amount = Math.round(amount);
      request.steps = stepsFor(request.process, request.amount);
      request.stepIndex = 0;
      request.status = "pending";
      request.history.push(event(ctx.actor, "resubmitted", null, ctx.reason));
      log(ctx, "approval.resubmitted", "approval", request.id, request.code, { sensitive: true, changes: [{ field: "amount", from: String(before), to: String(request.amount) }] });
      return structuredClone(request);
    },
    async close(id, payment, ctx) {
      const request = find(ops.approvals, id);
      if (request.status !== "approved") throw new ApiError("conflict", request.status === "closed" ? "This request is already closed." : "Only an approved request can be closed.", 409);
      if (request.initiator.id === ctx.actor.id && request.process !== "refund") refuse(ctx, "approval.closed", request, "Someone other than the initiator must record the payment.");
      if (request.process === "host_payout" && holds.some((hold) => hold.hostId === request.payee.id)) invalid("reference", "Payouts to this host are on hold. Release the hold first.");
      if (!payment.reference.trim()) invalid("reference", "Enter the payment reference.");
      request.payment = { ...payment, recordedAt: now(), recordedBy: ctx.actor.name };
      request.status = "closed";
      request.history.push(event(ctx.actor, "closed", null, `${payment.method.toUpperCase()} ${payment.reference}. ${payment.note}`.trim()));
      settle(request, ctx);
      log(ctx, "approval.closed", "approval", request.id, request.code, { sensitive: true, changes: [{ field: "payment_reference", from: "—", to: payment.reference }] });
      return structuredClone(request);
    },
    async processes() {
      return structuredClone(ops.processes);
    },
    async saveProcess(input, ctx) {
      const index = ops.processes.findIndex((item) => item.id === input.id);
      const process = ops.processes[index] ?? notFound();
      if (input.steps.length === 0) invalid("steps", "Add at least one step.");
      const next = { ...structuredClone(input), updatedAt: now(), updatedBy: ctx.actor.name };
      ops.processes[index] = next;
      log(ctx, "approval.process_updated", "settings", input.id, `Approval workflow: ${input.id}`, { sensitive: true, changes: diff({ enabled: process.enabled, steps: process.steps.map((step) => `${step.name} (${step.approverRole}, ≥${step.minAmount})`) }, { enabled: next.enabled, steps: next.steps.map((step) => `${step.name} (${step.approverRole}, ≥${step.minAmount})`) }) });
      return structuredClone(next);
    },
  },

  payoutHolds: {
    async list() {
      return structuredClone(holds);
    },
    async set(hostId, held, ctx) {
      const host = db.users.find((item) => item.id === hostId && item.role === "host") ?? notFound();
      const index = holds.findIndex((item) => item.hostId === hostId);
      if (held && index === -1) holds.push({ hostId, hostName: host.name, reason: ctx.reason, since: now(), by: ctx.actor.name });
      else if (!held && index !== -1) holds.splice(index, 1);
      else throw new ApiError("conflict", held ? "Payouts are already on hold." : "Payouts are not on hold.", 409);
      log(ctx, held ? "payout.hold_placed" : "payout.hold_released", "user", host.id, host.name, { sensitive: true });
      return structuredClone(holds);
    },
  },

  claims: {
    async list(query) {
      for (const item of ops.claims) refreshClaim(item);
      const items = ops.claims.filter((item) => oneIn(query.status, item.status) && oneIn(query.type, item.kind) && matchesText(query, item.code, item.reservationCode, item.host.name, item.guest.name, item.listingTitle) && inRange(query, item.filedAt));
      return structuredClone(paginate(items, query, "filedAt"));
    },
    async get(id) {
      const item = ops.claims.find((entry) => entry.id === id);
      if (!item) return null;
      refreshClaim(item);
      return detail(item);
    },
    async decide(id, input, ctx) {
      const item = find(ops.claims, id);
      if (["approved", "partially_approved", "rejected", "closed"].includes(item.status)) throw new ApiError("conflict", "This case already has a decision.", 409);
      if (item.status === "awaiting_guest") invalid("outcome", "Wait for the guest's response or the 24-hour deadline.");
      const amount = input.outcome === "rejected" ? 0 : Math.round(input.approvedAmount);
      if (input.outcome !== "rejected" && (amount <= 0 || amount > item.requestedAmount)) invalid("approvedAmount", "Enter an amount between 1 and the amount requested.");
      if (input.outcome === "approved" && amount !== item.requestedAmount) invalid("approvedAmount", "A full approval pays the amount requested. Use partial approval for less.");
      if (input.outcome === "partially_approved" && amount >= item.requestedAmount) invalid("approvedAmount", "A partial approval must be less than the amount requested.");
      const payer = input.outcome === "rejected" ? "none" : input.payer;
      let approvalId: string | null = null;
      if (payer === "fund") {
        const limit = fundLimit(item);
        if (amount > limit) {
          // DMG-02: above the commission limit the fund pays only through the approval workflow.
          const request = await mockAdminOpsService.approvals.create({ process: "damage_payout", payeeId: item.host.id, amount, title: `Damage fund payout for ${item.code}`, subjectId: item.id }, { ...ctx, reason: `${item.code}: above fund limit ${limit} BDT. ${ctx.reason}` });
          approvalId = request.id;
        } else {
          ledger("claim_payout", amount, item.host, item.code, { reservationId: item.reservationId, reservationCode: item.reservationCode });
        }
      } else if (payer === "guest") {
        // The guest is asked to pay (collection request). Recorded as pending; no charge is made here.
        ledger("claim_payout", amount, item.host, item.code, { status: "pending", guestId: item.guest.id, guestName: item.guest.name, reservationId: item.reservationId, reservationCode: item.reservationCode });
      }
      item.status = input.outcome;
      item.decision = { approvedAmount: amount, payer, reason: ctx.reason, decidedBy: ctx.actor.name, decidedAt: now(), approvalId };
      item.history.push(event(ctx.actor, input.outcome === "rejected" ? "reject" : "approve", null, `${amount} BDT, payer: ${payer}. ${ctx.reason}`));
      log(ctx, `claim.${input.outcome}`, "claim", item.id, item.code, { sensitive: true, changes: [{ field: "approved_amount", from: String(item.requestedAmount), to: String(amount) }, { field: "payer", from: "—", to: payer }] });
      return detail(item);
    },
    async escalate(id, ctx) {
      const item = find(ops.claims, id);
      if (item.status !== "awaiting_guest" && item.status !== "under_review") throw new ApiError("conflict", "Only an open case can be escalated.", 409);
      item.status = "escalated";
      item.history.push(event(ctx.actor, "send_back", null, `Escalated: ${ctx.reason}`));
      log(ctx, "claim.escalated", "claim", item.id, item.code);
      return detail(item);
    },
    async addNote(id, body, ctx) {
      const item = find(ops.claims, id);
      item.notes.push({ id: nextMockId("cln"), at: now(), author: ctx.actor.name, body });
      log(ctx, "claim.note_added", "claim", item.id, item.code);
      return detail(item);
    },
    async close(id, ctx) {
      const item = find(ops.claims, id);
      if (!["approved", "partially_approved", "rejected"].includes(item.status)) throw new ApiError("conflict", "Decide the case before closing it.", 409);
      if (item.decision?.approvalId) {
        const request = ops.approvals.find((entry) => entry.id === item.decision?.approvalId);
        if (request && request.status !== "closed" && request.status !== "rejected") invalid("status", "The fund payout is still waiting for approval.");
      }
      item.status = "closed";
      item.history.push(event(ctx.actor, "closed", null, ctx.reason));
      log(ctx, "claim.closed", "claim", item.id, item.code);
      return detail(item);
    },
  },

  referrals: {
    async list(query) {
      const items = ops.referrals.filter((item) => oneIn(query.status, item.status) && oneIn(query.type, item.direction) && matchesText(query, item.code, item.referrer.name, item.referee.name) && inRange(query, item.createdAt));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async rules() {
      return structuredClone(ops.rules);
    },
    async saveRule(input, ctx) {
      const index = ops.rules.findIndex((item) => item.direction === input.direction);
      if (index === -1) notFound();
      const before = ops.rules[index]!;
      const next = { ...structuredClone(input), updatedAt: now(), updatedBy: ctx.actor.name };
      ops.rules[index] = next;
      log(ctx, "referral.rule_updated", "settings", input.direction, `Referral rule ${input.direction}`, { sensitive: true, changes: diff({ ...before, updatedAt: "", updatedBy: "" }, { ...next, updatedAt: "", updatedBy: "" }).map((change) => ({ ...change, from: change.from.slice(0, 80), to: change.to.slice(0, 80) })) });
      return structuredClone(next);
    },
    async review(id, outcome, ctx) {
      const item = find(ops.referrals, id);
      if (item.status !== "flagged") throw new ApiError("conflict", "Only flagged referrals need review.", 409);
      if (outcome === "void") {
        item.referrerReward = 0;
        item.refereeReward = 0;
        addEvent(item, "rejected", ctx.actor.name, ctx.reason);
      } else if (item.bookingId) {
        addEvent(item, "approved", ctx.actor.name, ctx.reason);
        creditWallets(item, ruleFor(item), "Referral reward (cleared after review)");
        addEvent(item, "credited", ctx.actor.name, `${item.referrerReward} BDT to ${item.referrer.name}`);
      } else addEvent(item, "pending", ctx.actor.name, ctx.reason);
      log(ctx, `referral.${outcome}`, "referral", item.id, item.code, { sensitive: true, changes: [{ field: "status", from: "flagged", to: item.status }] });
      return structuredClone(item);
    },
    async codes(query) {
      const items = db.users.filter((user) => oneIn(query.role, user.role) && matchesText(query, user.name, user.email, user.id, referralCodes.get(user.id)?.code));
      const page = paginate(items, query, "name");
      const result = { ...page, items: page.items.map(codeRecord) };
      persist();
      return structuredClone(result);
    },
    async codeFor(userId) {
      const user = db.users.find((item) => item.id === userId) ?? notFound();
      const record = codeRecord(user);
      persist();
      const referredBy = ops.referrals.find((item) => item.referee.id === userId) ?? null;
      return structuredClone({ ...record, referredBy });
    },
    async attribute(refereeId, code, signals, ctx) {
      const referee = db.users.find((item) => item.id === refereeId) ?? invalid("refereeId", "Choose an existing user.");
      const owner = [...referralCodes.entries()].find(([, value]) => value.code === code.trim().toUpperCase());
      if (!owner) invalid("referralCode", "That referral code does not exist.");
      const referrer = db.users.find((item) => item.id === owner[0]) ?? invalid("referralCode", "That referral code does not exist.");
      if (referrer.id === referee.id) invalid("referralCode", "A user cannot refer themselves.");
      if (ops.referrals.some((item) => item.referee.id === referee.id)) invalid("referralCode", "This user was already referred.");
      const direction = `${referrer.role === "guest" ? "guest" : "host"}_${referee.role === "guest" ? "guest" : "host"}` as Referral["direction"];
      const flags: Referral["flags"] = [];
      const digits = (value: string | null | undefined) => (value ?? "").replace(/\D/g, "").slice(-10);
      if (signals.phone && (digits(signals.phone) === digits(referrer.phone) || ops.referrals.some((item) => item.referrer.id === referrer.id && digits(db.users.find((user) => user.id === item.referee.id)?.phone) === digits(signals.phone)))) flags.push("same_phone");
      if (referee.phone && digits(referee.phone) === digits(referrer.phone) && !flags.includes("same_phone")) flags.push("same_phone");
      if (signals.device && signals.device === `device:${referrer.id}`) flags.push("same_device");
      if (signals.payment && signals.payment === `payment:${referrer.id}`) flags.push("same_payment");
      const item: Referral = {
        id: nextMockId("ref"),
        code: owner[1].code,
        direction,
        referrer: { id: referrer.id, name: referrer.name },
        referee: { id: referee.id, name: referee.name },
        createdAt: now(),
        status: "pending",
        bookingsCounted: 0,
        referrerReward: 0,
        refereeReward: 0,
        flags,
        bookingId: null,
        bookingCode: null,
        creditedAt: null,
        adjustments: 0,
        history: [{ at: now(), status: "pending", by: "system", note: flags.length ? `Attributed at registration; signals: ${flags.join(", ")}` : "Attributed at registration" }],
      };
      ops.referrals.unshift(item);
      log(ctx, "referral.attributed", "referral", item.id, item.code, { changes: [{ field: "referee", from: "—", to: referee.name }, ...(flags.length ? [{ field: "flags", from: "", to: flags.join(", ") }] : [])] });
      return structuredClone(item);
    },
    async decide(id, status, ctx) {
      const item = find(ops.referrals, id);
      const before = item.status;
      if (status === "withdrawn") {
        if (item.status !== "credited") throw new ApiError("conflict", "Only a credited reward can be withdrawn.", 409);
        const wallet = walletOf(item.referrer.id);
        wallet.entries.unshift({ id: nextMockId("we"), kind: "referral", amount: -item.referrerReward, at: now(), expiresAt: null, note: `Reward withdrawn (${item.code}): ${ctx.reason}` });
        wallet.balances.referral -= item.referrerReward;
        addEvent(item, "withdrawn", ctx.actor.name, ctx.reason);
      } else {
        if (item.status === "credited" || item.status === "withdrawn") throw new ApiError("conflict", "This referral is already settled.", 409);
        if (status === "rejected") {
          item.referrerReward = 0;
          item.refereeReward = 0;
          addEvent(item, "rejected", ctx.actor.name, ctx.reason);
        } else {
          if (!item.bookingId) throw new ApiError("conflict", "Approve only after the referred user's paid booking.", 409);
          addEvent(item, "approved", ctx.actor.name, ctx.reason);
          creditWallets(item, ruleFor(item), "Referral reward (approved manually)");
          addEvent(item, "credited", ctx.actor.name, `${item.referrerReward} BDT to ${item.referrer.name}`);
        }
      }
      log(ctx, `referral.${status}`, "referral", item.id, item.code, { sensitive: true, changes: [{ field: "status", from: before, to: item.status }] });
      return structuredClone(item);
    },
    async adjust(id, amount, ctx) {
      const item = find(ops.referrals, id);
      if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 50000) invalid("amount", "Enter a whole amount from -50,000 to 50,000 BDT (not 0).");
      const wallet = walletOf(item.referrer.id);
      if (wallet.balances.referral + amount < 0) invalid("amount", "The wallet cannot go below zero.");
      wallet.entries.unshift({ id: nextMockId("we"), kind: "referral", amount, at: now(), expiresAt: null, note: `Manual adjustment (${item.code}): ${ctx.reason}` });
      wallet.balances.referral += amount;
      item.adjustments = (item.adjustments ?? 0) + amount;
      item.history = [...(item.history ?? []), { at: now(), status: item.status, by: ctx.actor.name, note: `Adjustment ${amount > 0 ? "+" : ""}${amount} BDT: ${ctx.reason}` }];
      log(ctx, "referral.adjusted", "referral", item.id, item.code, { sensitive: true, changes: [{ field: "wallet.referral", from: String(wallet.balances.referral - amount), to: String(wallet.balances.referral) }] });
      return structuredClone(item);
    },
    async analytics() {
      const byStatus: Record<ReferralStatus, number> = { pending: 0, flagged: 0, approved: 0, credited: 0, rejected: 0, withdrawn: 0 };
      for (const item of ops.referrals) byStatus[item.status] += 1;
      const converted = ops.referrals.filter((item) => item.bookingsCounted > 0).length;
      const totals = new Map<string, { userId: string; name: string; referred: number; earned: number }>();
      for (const item of ops.referrals) {
        const entry = totals.get(item.referrer.id) ?? { userId: item.referrer.id, name: item.referrer.name, referred: 0, earned: 0 };
        entry.referred += 1;
        entry.earned += (item.status === "credited" ? item.referrerReward : 0) + (item.adjustments ?? 0);
        totals.set(item.referrer.id, entry);
      }
      return {
        total: ops.referrals.length,
        byStatus,
        conversionRate: ops.referrals.length ? converted / ops.referrals.length : 0,
        creditedAmount: ops.referrals.reduce((sum, item) => sum + (item.status === "credited" ? item.referrerReward + item.refereeReward : 0), 0),
        pendingReview: byStatus.flagged,
        topReferrers: [...totals.values()].sort((a, b) => b.earned - a.earned || b.referred - a.referred).slice(0, 5),
      };
    },
    async wallets(query) {
      const items = ops.wallets.filter((item) => oneIn(query.role, item.role) && matchesText(query, item.name, item.userId));
      return structuredClone(paginate(items, query, "name"));
    },
    async grantCredit(userId, kind, amount, expiresAt, ctx) {
      if (!Number.isFinite(amount) || amount <= 0 || amount > 50000) invalid("amount", "Enter an amount from 1 to 50,000 BDT.");
      const wallet = walletOf(userId);
      wallet.entries.unshift({ id: nextMockId("we"), kind, amount: Math.round(amount), at: now(), expiresAt, note: ctx.reason });
      wallet.balances[kind] += Math.round(amount);
      log(ctx, "wallet.credit_granted", "wallet", userId, wallet.name, { sensitive: true, changes: [{ field: kind, from: String(wallet.balances[kind] - Math.round(amount)), to: String(wallet.balances[kind]) }] });
      return structuredClone(wallet);
    },
    async loyalty() {
      return structuredClone(ops.loyalty);
    },
    async saveLoyalty(settings, ctx) {
      const before = { ...ops.loyalty };
      Object.assign(ops.loyalty, settings);
      log(ctx, "loyalty.settings_updated", "settings", "loyalty", "Loyalty settings", { sensitive: true, changes: diff(before, ops.loyalty) });
      return structuredClone(ops.loyalty);
    },
    async giftCards(query) {
      const today = db.TODAY;
      for (const card of ops.giftCards) if (card.status === "active" && card.expiresAt < today) card.status = "expired";
      const items = ops.giftCards.filter((item) => oneIn(query.status, item.status) && matchesText(query, item.code, item.issuedTo?.name));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async issueGiftCard(input, ctx) {
      if (!Number.isFinite(input.amount) || input.amount < 100 || input.amount > 100000) invalid("amount", "Enter an amount from 100 to 100,000 BDT.");
      if (input.expiresAt <= db.TODAY || input.expiresAt > addDays(db.TODAY, 730)) invalid("expiresAt", "Choose an expiry date within the next two years.");
      const issuedTo = input.issuedToId ? payeeOf(input.issuedToId) : null;
      let code = "";
      do code = `GIFT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      while (ops.giftCards.some((card) => card.code === code));
      const card = { id: nextMockId("gc"), code, amount: Math.round(input.amount), balance: Math.round(input.amount), issuedTo, expiresAt: input.expiresAt, status: "active" as const, createdAt: now(), createdBy: ctx.actor.name };
      ops.giftCards.unshift(card);
      if (issuedTo) {
        const wallet = walletOf(issuedTo.id);
        wallet.entries.unshift({ id: nextMockId("we"), kind: "gift_card", amount: card.amount, at: now(), expiresAt: card.expiresAt, note: card.code });
        wallet.balances.gift_card += card.amount;
      }
      log(ctx, "gift_card.issued", "gift_card", card.id, card.code, { sensitive: true, changes: [{ field: "amount", from: "—", to: String(card.amount) }] });
      return structuredClone(card);
    },
    async disableGiftCard(id, ctx) {
      const card = find(ops.giftCards, id);
      if (card.status !== "active") throw new ApiError("conflict", "Only an active gift card can be disabled.", 409);
      card.status = "disabled";
      log(ctx, "gift_card.disabled", "gift_card", card.id, card.code, { sensitive: true });
      return structuredClone(card);
    },
  },

  providers: {
    async list(query) {
      const items = ops.providers.filter((item) => oneIn(query.status, item.status) && (query.type === undefined || item.categoryIds.some((id) => oneIn(query.type, id))) && matchesText(query, item.name, item.email, item.phone, item.area));
      return structuredClone(paginate(items, query, "appliedAt"));
    },
    async setStatus(id, status, ctx) {
      const item = find(ops.providers, id);
      if (item.status === status) throw new ApiError("conflict", "The provider already has this status.", 409);
      const before = item.status;
      item.status = status;
      item.statusReason = status === "verified" ? null : ctx.reason;
      if (status === "suspended" || status === "rejected") for (const service of ops.services) if (service.providerId === id && service.status === "approved") service.status = "suspended";
      log(ctx, `provider.${status}`, "provider", item.id, item.name, { changes: [{ field: "status", from: before, to: status }] });
      return structuredClone(item);
    },
    async categories() {
      return structuredClone(ops.categories);
    },
    async saveCategory(category, ctx) {
      const index = ops.categories.findIndex((item) => item.id === category.id);
      if (index === -1 && ops.categories.some((item) => item.name.toLowerCase() === category.name.toLowerCase() && item.kind === category.kind)) invalid("name", "A category with this name already exists.");
      const before = index === -1 ? null : ops.categories[index]!;
      if (index === -1) ops.categories.push(structuredClone(category));
      else ops.categories[index] = structuredClone(category);
      log(ctx, before ? "service_category.updated" : "service_category.created", "settings", category.id, category.name, { changes: before ? diff(before, category) : [] });
      return structuredClone(category);
    },
    async services(query) {
      const items = ops.services.filter((item) => oneIn(query.status, item.status) && oneIn(query.type, item.kind) && matchesText(query, item.title, item.providerName));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async setServiceStatus(id, status, ctx) {
      const item = find(ops.services, id);
      if (item.status === status) throw new ApiError("conflict", "The listing already has this status.", 409);
      const provider = find(ops.providers, item.providerId);
      if (status === "approved" && provider.status !== "verified") invalid("status", "Verify the provider before approving their listings.");
      const before = item.status;
      item.status = status;
      item.statusReason = status === "approved" ? null : ctx.reason;
      log(ctx, `service.${status}`, "service", item.id, item.title, { changes: [{ field: "status", from: before, to: status }] });
      return structuredClone(item);
    },
    async updateService(id, patch, ctx) {
      const item = find(ops.services, id);
      if (!Number.isFinite(patch.price) || patch.price < 100 || patch.price > 500000) invalid("price", "Enter a price from 100 to 500,000 BDT.");
      if (patch.days.length === 0 || patch.days.some((value) => !Number.isInteger(value) || value < 0 || value > 6)) invalid("days", "Choose at least one day.");
      const before = { price: item.price, days: item.days };
      item.price = Math.round(patch.price);
      item.days = [...new Set(patch.days)].sort();
      log(ctx, "service.updated", "service", item.id, item.title, { changes: diff(before, { price: item.price, days: item.days }) });
      return structuredClone(item);
    },
  },

  reports: {
    async exportCsv(name, from, to, ctx) {
      const csv = report(name, from, to);
      log(ctx, "report.exported", "report", name, name, { changes: [{ field: "period", from: from ?? "start", to: to ?? "today" }] });
      return csv;
    },
  },

  // No file generator exists in development: the console says so instead of faking a download.
  exports: {
    async create() {
      throw new ApiError("not_configured");
    },
    async get() {
      return null;
    },
    async download() {
      throw new ApiError("not_configured");
    },
  },

  async recordDenied(actor: AuditActor, permission, where) {
    record({ actor, reason: `Missing permission ${permission}` }, "access.denied", { type: "access", id: where, label: where }, { outcome: "denied", sensitive: true });
  },
};

/** For the payouts screen: whether a host's payouts are paused. */
export function isPayoutHeld(hostId: string): boolean {
  return holds.some((hold) => hold.hostId === hostId);
}

export type { WalletEntryKind, ApprovalAction };
