"use server";

import { SENSITIVE_PERMISSIONS, type AdminPermission } from "@/config/admin-permissions";
import { adminOpsApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { isIsoDate, toIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";
import type { MutationContext, PaymentMethod } from "@/types/admin";
import {
  APPROVAL_PROCESSES,
  APPROVER_ROLES,
  REFERRAL_DIRECTIONS,
  type ApprovalAction,
  type ApprovalProcess,
  type ProviderStatus,
  type ReferralRule,
  type RewardType,
  type ServiceStatus,
} from "@/types/admin-ops";

/*
 * Admin operations mutations: permission check on the server, input
 * validation, mandatory reasons for money and trust decisions, then the
 * service (which repeats the business rules, as the backend will).
 */

type Outcome<T> = Promise<ActionResult<T>>;
type Values = Record<string, string>;

const ID = /^[a-z0-9_.:-]{1,80}$/i;
const api = adminOpsApi;

function oneOf<const T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && options.some((option) => option === value);
}

async function reject<T>(fieldErrors?: Record<string, string>): Outcome<T> {
  const { t } = await getRequestI18n();
  const fields = fieldErrors ? Object.fromEntries(Object.keys(fieldErrors).map((field) => [field, t("admin.ops.checkField")])) : undefined;
  return { ok: false, message: t(fieldErrors ? "admin.validation.fixFields" : "admin.validation.badRequest"), fieldErrors: fields };
}

async function perform<T>(permission: AdminPermission, reason: string, work: (ctx: MutationContext) => Promise<T>, reasonRequired = SENSITIVE_PERMISSIONS.includes(permission)): Outcome<T> {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (reasonRequired && text.length < 5) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.reasonRequired") };
  }
  try {
    const staff = await requirePermission(permission);
    return { ok: true, data: await work(contextFor(staff, text)) };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

const amountOf = (value: string | undefined) => (value && /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : Number.NaN);
const dateOf = (value: string | undefined): IsoDate | null => (value && isIsoDate(value) ? toIsoDate(value) : null);
const text = (value: string | undefined, max: number) => (value ?? "").trim().slice(0, max);

// ---------------------------------------------------------------- approvals

export async function createApprovalAction(values: Values, reason: string): Outcome<{ id: string }> {
  const amount = amountOf(values.amount);
  const title = text(values.title, 120);
  if (!oneOf(values.process, APPROVAL_PROCESSES) || !ID.test(values.payeeId ?? "")) return reject({ ...(oneOf(values.process, APPROVAL_PROCESSES) ? {} : { process: "—" }), ...(ID.test(values.payeeId ?? "") ? {} : { payeeId: "—" }) });
  if (!Number.isFinite(amount) || title.length < 3) return reject({ ...(Number.isFinite(amount) ? {} : { amount: "—" }), ...(title.length < 3 ? { title: "—" } : {}) });
  const process = values.process;
  const payeeId = values.payeeId ?? "";
  return perform("approvals.act", reason, async (ctx) => ({ id: (await api().approvals.create({ process, payeeId, amount, title, subjectId: null }, ctx)).id }), true);
}

/** Sends a pending payout into the host-payout approval workflow (APR-03). */
export async function sendPayoutForApprovalAction(payoutId: string, hostId: string, hostName: string, amount: number, reason: string): Outcome<{ id: string }> {
  if (!ID.test(payoutId) || !ID.test(hostId) || !Number.isFinite(amount)) return reject();
  return perform("approvals.act", reason, async (ctx) => ({ id: (await api().approvals.create({ process: "host_payout", payeeId: hostId, amount, title: `Payout to ${hostName.slice(0, 80)}`, subjectId: payoutId }, ctx)).id }), false);
}

export async function actOnApprovalAction(id: string, action: ApprovalAction, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(action, ["recommend", "approve", "send_back", "reject"] as const)) return reject();
  return perform("approvals.act", reason, async (ctx) => {
    await api().approvals.act(id, action, ctx);
    return null;
  }, action !== "approve" && action !== "recommend");
}

export async function resubmitApprovalAction(id: string, values: Values, reason: string): Outcome<null> {
  const amount = amountOf(values.amount);
  if (!ID.test(id) || !Number.isFinite(amount)) return reject({ amount: "—" });
  return perform("approvals.act", reason, async (ctx) => {
    await api().approvals.resubmit(id, amount, ctx);
    return null;
  }, true);
}

export async function closeApprovalAction(id: string, values: Values, reason: string): Outcome<null> {
  const method = values.method;
  const reference = text(values.reference, 80);
  if (!ID.test(id) || !oneOf(method, ["bkash", "nagad", "bank", "card"] as const satisfies readonly PaymentMethod[])) return reject({ method: "—" });
  if (reference.length < 3) return reject({ reference: "—" });
  return perform("finance.manage", reason, async (ctx) => {
    await api().approvals.close(id, { method, reference, note: text(values.note, 300) }, ctx);
    return null;
  }, false);
}

export async function saveApprovalProcessAction(input: unknown, reason: string): Outcome<null> {
  if (typeof input !== "object" || input === null) return reject();
  const candidate = input as Partial<ApprovalProcess>;
  if (!oneOf(candidate.id, APPROVAL_PROCESSES) || typeof candidate.enabled !== "boolean" || !Array.isArray(candidate.steps) || candidate.steps.length === 0 || candidate.steps.length > 6) return reject({ steps: "—" });
  const steps = candidate.steps.map((step, index) => ({
    id: typeof step.id === "string" && ID.test(step.id) ? step.id : `step_${index + 1}`,
    name: typeof step.name === "string" ? step.name.trim().slice(0, 80) : "",
    approverRole: step.approverRole,
    minAmount: Number(step.minAmount),
    actions: Array.isArray(step.actions) ? step.actions.filter((action) => oneOf(action, ["recommend", "approve", "send_back", "reject"] as const)) : [],
  }));
  if (steps.some((step) => step.name.length < 3 || !oneOf(step.approverRole, APPROVER_ROLES) || !Number.isFinite(step.minAmount) || step.minAmount < 0 || !step.actions.includes("approve"))) return reject({ steps: "—" });
  const id = candidate.id;
  const enabled = candidate.enabled;
  return perform("approvals.configure", reason, async (ctx) => {
    await api().approvals.saveProcess({ id, enabled, steps: steps.map((step) => ({ ...step, approverRole: step.approverRole === "super_admin" ? "super_admin" : "admin" })) }, ctx);
    return null;
  }, true);
}

export async function setPayoutHoldAction(hostId: string, held: boolean, reason: string): Outcome<null> {
  if (!ID.test(hostId)) return reject();
  return perform("finance.manage", reason, async (ctx) => {
    await api().payoutHolds.set(hostId, held, ctx);
    return null;
  }, true);
}

// ---------------------------------------------------------------- resolution centre

export async function decideClaimAction(id: string, values: Values, reason: string): Outcome<null> {
  const outcome = values.outcome;
  const payer = values.payer || "none";
  const approvedAmount = outcome === "rejected" ? 0 : amountOf(values.approvedAmount);
  if (!ID.test(id) || !oneOf(outcome, ["approved", "partially_approved", "rejected"] as const)) return reject({ outcome: "—" });
  if (!oneOf(payer, ["guest", "fund", "none"] as const) || (outcome !== "rejected" && payer === "none")) return reject({ payer: "—" });
  if (!Number.isFinite(approvedAmount)) return reject({ approvedAmount: "—" });
  return perform("resolution.manage", reason, async (ctx) => {
    await api().claims.decide(id, { outcome, approvedAmount, payer }, ctx);
    return null;
  }, true);
}

export async function escalateClaimAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return reject();
  return perform("resolution.manage", reason, async (ctx) => {
    await api().claims.escalate(id, ctx);
    return null;
  }, true);
}

export async function closeClaimAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return reject();
  return perform("resolution.manage", reason, async (ctx) => {
    await api().claims.close(id, ctx);
    return null;
  }, false);
}

export async function addClaimNoteAction(id: string, values: Values): Outcome<null> {
  const body = text(values.body, 1000);
  if (!ID.test(id) || body.length < 2) return reject({ body: "—" });
  return perform("resolution.manage", "Internal note", async (ctx) => {
    await api().claims.addNote(id, body, ctx);
    return null;
  }, false);
}

// ---------------------------------------------------------------- referrals and loyalty

export async function reviewReferralAction(id: string, outcome: "cleared" | "void", reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(outcome, ["cleared", "void"] as const)) return reject();
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.review(id, outcome, ctx);
    return null;
  }, true);
}

const REWARD_TYPES = ["fixed", "pct_commission", "pct_booking", "points"] as const satisfies readonly RewardType[];

export async function saveReferralRuleAction(direction: string, values: Values, reason: string): Outcome<null> {
  if (!oneOf(direction, REFERRAL_DIRECTIONS)) return reject();
  const errors: Record<string, string> = {};
  const number = (name: string, min: number, max: number) => {
    const value = amountOf(values[name]);
    if (!Number.isFinite(value) || value < min || value > max) errors[name] = "—";
    return value;
  };
  const dateOrNull = (name: string): IsoDate | null => {
    const value = (values[name] ?? "").trim();
    if (!value) return null;
    if (!isIsoDate(value)) {
      errors[name] = "—";
      return null;
    }
    return value;
  };
  const referrerType = values.referrerType;
  const refereeType = values.refereeType;
  if (!oneOf(referrerType, REWARD_TYPES)) errors.referrerType = "—";
  if (!oneOf(refereeType, REWARD_TYPES)) errors.refereeType = "—";
  const rule: Omit<ReferralRule, "updatedAt" | "updatedBy"> = {
    direction,
    enabled: values.enabled === "yes",
    referrer: { type: oneOf(referrerType, REWARD_TYPES) ? referrerType : "fixed", value: number("referrerValue", 0, 100000) },
    referee: { type: oneOf(refereeType, REWARD_TYPES) ? refereeType : "fixed", value: number("refereeValue", 0, 100000) },
    qualifyingBookings: number("qualifyingBookings", 1, 50),
    capPerReferee: number("capPerReferee", 0, 1000000),
    validityDays: number("validityDays", 1, 3650),
    minBooking: values.minBooking ? number("minBooking", 0, 10_000_000) : 0,
    campaignStart: dateOrNull("campaignStart"),
    campaignEnd: dateOrNull("campaignEnd"),
    maxRewardsPerReferrer: values.maxRewardsPerReferrer ? number("maxRewardsPerReferrer", 0, 10_000) : 0,
    rewardExpiryDays: values.rewardExpiryDays ? number("rewardExpiryDays", 0, 3650) : 365,
  };
  if (rule.campaignStart && rule.campaignEnd && rule.campaignEnd < rule.campaignStart) errors.campaignEnd = "—";
  for (const side of ["referrer", "referee"] as const) if (rule[side].type.startsWith("pct") && rule[side].value > 100) errors[`${side}Value`] = "—";
  if (Object.keys(errors).length > 0) return reject(errors);
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.saveRule(rule, ctx);
    return null;
  }, true);
}

export async function saveLoyaltyAction(values: Values, reason: string): Outcome<null> {
  const earn = amountOf(values.earnPercent);
  const expiry = amountOf(values.expiryMonths);
  const cover = amountOf(values.maxCoverPercent);
  const point = amountOf(values.pointValue);
  const errors: Record<string, string> = {};
  if (!Number.isFinite(earn) || earn < 0 || earn > 20) errors.earnPercent = "—";
  if (!Number.isInteger(expiry) || expiry < 1 || expiry > 60) errors.expiryMonths = "—";
  if (!Number.isFinite(cover) || cover < 0 || cover > 100) errors.maxCoverPercent = "—";
  if (!Number.isFinite(point) || point <= 0 || point > 100) errors.pointValue = "—";
  if (Object.keys(errors).length > 0) return reject(errors);
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.saveLoyalty({ earnRate: earn / 100, expiryMonths: expiry, maxCoverRate: cover / 100, pointValue: point }, ctx);
    return null;
  }, true);
}

export async function grantCreditAction(values: Values, reason: string): Outcome<null> {
  const amount = amountOf(values.amount);
  const kind = values.kind;
  const expiresAt = values.expiresAt ? dateOf(values.expiresAt) : null;
  if (!ID.test(values.userId ?? "")) return reject({ userId: "—" });
  if (!oneOf(kind, ["travel_credit", "loyalty"] as const)) return reject({ kind: "—" });
  if (!Number.isFinite(amount)) return reject({ amount: "—" });
  if (values.expiresAt && !expiresAt) return reject({ expiresAt: "—" });
  const userId = values.userId ?? "";
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.grantCredit(userId, kind, amount, expiresAt, ctx);
    return null;
  }, true);
}

export async function issueGiftCardAction(values: Values, reason: string): Outcome<null> {
  const amount = amountOf(values.amount);
  const expiresAt = dateOf(values.expiresAt);
  const issuedToId = values.issuedToId ? values.issuedToId : null;
  if (!Number.isFinite(amount)) return reject({ amount: "—" });
  if (!expiresAt) return reject({ expiresAt: "—" });
  if (issuedToId !== null && !ID.test(issuedToId)) return reject({ issuedToId: "—" });
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.issueGiftCard({ amount, expiresAt, issuedToId }, ctx);
    return null;
  }, true);
}

export async function disableGiftCardAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return reject();
  return perform("referrals.manage", reason, async (ctx) => {
    await api().referrals.disableGiftCard(id, ctx);
    return null;
  }, true);
}

// ---------------------------------------------------------------- providers

export async function setProviderStatusAction(id: string, status: ProviderStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["verified", "rejected", "suspended"] as const)) return reject();
  return perform("providers.manage", reason, async (ctx) => {
    await api().providers.setStatus(id, status, ctx);
    return null;
  }, status !== "verified");
}

export async function setServiceStatusAction(id: string, status: ServiceStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["approved", "rejected", "suspended"] as const)) return reject();
  return perform("providers.manage", reason, async (ctx) => {
    await api().providers.setServiceStatus(id, status, ctx);
    return null;
  }, status !== "approved");
}

export async function updateServiceAction(id: string, values: Values, reason: string): Outcome<null> {
  const price = amountOf(values.price);
  const days = (values.days ?? "").split(",").filter(Boolean).map(Number);
  if (!ID.test(id)) return reject();
  if (!Number.isFinite(price)) return reject({ price: "—" });
  return perform("providers.manage", reason, async (ctx) => {
    await api().providers.updateService(id, { price, days }, ctx);
    return null;
  }, false);
}

export async function saveServiceCategoryAction(id: string | null, values: Values, reason: string): Outcome<null> {
  const name = text(values.name, 60);
  const nameBn = text(values.nameBn, 60);
  const kind = values.kind;
  if (name.length < 2 || nameBn.length < 1) return reject({ ...(name.length < 2 ? { name: "—" } : {}), ...(nameBn.length < 1 ? { nameBn: "—" } : {}) });
  if (!oneOf(kind, ["assistance", "experience"] as const)) return reject({ kind: "—" });
  const categoryId = id && ID.test(id) ? id : `cat_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 30)}`;
  return perform("providers.manage", reason, async (ctx) => {
    await api().providers.saveCategory({ id: categoryId, kind, name, nameBn, enabled: values.enabled !== "no" }, ctx);
    return null;
  }, false);
}
