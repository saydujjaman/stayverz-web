import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse, type Validator } from "@/lib/api/schema";
import type { QueryValue } from "@/lib/api/types";
import type { ListQuery, MutationContext, Page } from "@/types/admin";
import type { ExportDownload, ExportJob } from "@/types/admin-exports";
import type { ApprovalProcess, ApprovalRequest, Claim, ClaimDetail, GiftCard, LoyaltySettings, OpsOverview, PayoutHold, Provider, Referral, ReferralAnalytics, ReferralCode, ReferralRule, ServiceCategory, ServiceItem, Wallet } from "@/types/admin-ops";
import type { AdminOpsService } from "../admin-ops-contract";

/*
 * Admin operations over the Node.js API (PROPOSED, docs/ADMIN_API_CONTRACT.md
 * "Operations"). The backend takes the actor from the token, enforces the
 * permissions, separation of duties and thresholds, and writes the audit log.
 */

const e = endpoints.adminOps;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function shaped<T>(...keys: string[]): Validator<T> {
  return (value): value is T => isRecord(value) && keys.every((key) => key in value);
}
function pageOf<T>(item: Validator<T>): Validator<Page<T>> {
  return (value): value is Page<T> => isRecord(value) && Array.isArray(value.items) && value.items.every((entry) => item(entry)) && typeof value.total === "number";
}
const toQuery = (query: ListQuery): Record<string, QueryValue> => ({ ...query });

async function get<T>(path: string, validator: Validator<T>, query?: Record<string, QueryValue>): Promise<T> {
  return parse(validator, await apiRequest(path, { query }));
}
async function getOrNull<T>(path: string, validator: Validator<T>): Promise<T | null> {
  try {
    return await get(path, validator);
  } catch (error) {
    if (isApiError(error) && error.code === "not_found") return null;
    throw error;
  }
}
async function send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, validator: Validator<T>, ctx: MutationContext, body: Record<string, unknown> = {}): Promise<T> {
  return parse(validator, await apiRequest(path, { method, body: { ...body, reason: ctx.reason } }));
}

const approval = shaped<ApprovalRequest>("id", "process", "status", "steps", "history");
const process = shaped<ApprovalProcess>("id", "steps");
const hold = shaped<PayoutHold>("hostId");
const claim = shaped<Claim>("id", "kind", "status");
const claimDetail = shaped<ClaimDetail>("id", "kind", "status", "fundLimit");
const referral = shaped<Referral>("id", "direction", "status");
const rule = shaped<ReferralRule>("direction", "referrer", "referee");
const wallet = shaped<Wallet>("userId", "balances");
const loyalty = shaped<LoyaltySettings>("earnRate", "expiryMonths");
const giftCard = shaped<GiftCard>("id", "code", "status");
const provider = shaped<Provider>("id", "status", "categoryIds");
const category = shaped<ServiceCategory>("id", "kind", "name");
const service = shaped<ServiceItem>("id", "providerId", "status");
const overview = shaped<OpsOverview>("pendingApprovals", "openClaims");
const exportJob = shaped<ExportJob>("id", "resource", "format", "status");

export const httpAdminOpsService: AdminOpsService = {
  overview: () => get(e.overview, overview),
  approvals: {
    list: (query) => get(e.approvals, pageOf(approval), toQuery(query)),
    get: (id) => getOrNull(e.approval(id), approval),
    create: (input, ctx) => send("POST", e.approvals, approval, ctx, { ...input }),
    act: (id, action, ctx) => send("POST", e.approval(id, "actions"), approval, ctx, { action }),
    resubmit: (id, amount, ctx) => send("POST", e.approval(id, "resubmit"), approval, ctx, { amount }),
    close: (id, payment, ctx) => send("POST", e.approval(id, "close"), approval, ctx, { ...payment }),
    processes: () => get(e.approvalProcesses, arrayOf(process)),
    saveProcess: (input, ctx) => send("PUT", e.approvalProcess(input.id), process, ctx, { ...input }),
  },
  payoutHolds: {
    list: () => get(e.payoutHolds, arrayOf(hold)),
    set: (hostId, held, ctx) => send(held ? "PUT" : "DELETE", e.payoutHold(hostId), arrayOf(hold), ctx),
  },
  claims: {
    list: (query) => get(e.claims, pageOf(claim), toQuery(query)),
    get: (id) => getOrNull(e.claim(id), claimDetail),
    decide: (id, input, ctx) => send("POST", e.claim(id, "decision"), claimDetail, ctx, { ...input }),
    escalate: (id, ctx) => send("POST", e.claim(id, "escalate"), claimDetail, ctx),
    addNote: (id, body, ctx) => send("POST", e.claim(id, "notes"), claimDetail, ctx, { body }),
    close: (id, ctx) => send("POST", e.claim(id, "close"), claimDetail, ctx),
  },
  referrals: {
    list: (query) => get(e.referrals, pageOf(referral), toQuery(query)),
    rules: () => get(e.referralRules, arrayOf(rule)),
    saveRule: (input, ctx) => send("PUT", e.referralRule(input.direction), rule, ctx, { ...input }),
    review: (id, outcome, ctx) => send("POST", e.referral(id, "review"), referral, ctx, { outcome }),
    codes: (query) => get(`${e.referrals}/codes`, pageOf(shaped<ReferralCode>("userId", "code", "url")), toQuery(query)),
    codeFor: (userId) => get(`${e.referrals}/codes/${encodeURIComponent(userId)}`, shaped<ReferralCode & { referredBy: Referral | null }>("userId", "code", "url")),
    attribute: (refereeId, code, signals, ctx) => send("POST", `${e.referrals}/attributions`, referral, ctx, { refereeId, code, signals }),
    decide: (id, status, ctx) => send("POST", e.referral(id, "decision"), referral, ctx, { status }),
    adjust: (id, amount, ctx) => send("POST", e.referral(id, "adjustments"), referral, ctx, { amount }),
    analytics: () => get(`${e.referrals}/analytics`, shaped<ReferralAnalytics>("total", "byStatus")),
    wallets: (query) => get(e.wallets, pageOf(wallet), toQuery(query)),
    grantCredit: (userId, kind, amount, expiresAt, ctx) => send("POST", e.walletCredits(userId), wallet, ctx, { kind, amount, expiresAt }),
    loyalty: () => get(e.loyalty, loyalty),
    saveLoyalty: (settings, ctx) => send("PUT", e.loyalty, loyalty, ctx, { ...settings }),
    giftCards: (query) => get(e.giftCards, pageOf(giftCard), toQuery(query)),
    issueGiftCard: (input, ctx) => send("POST", e.giftCards, giftCard, ctx, { ...input }),
    disableGiftCard: (id, ctx) => send("POST", e.giftCard(id, "disable"), giftCard, ctx),
  },
  providers: {
    list: (query) => get(e.providers, pageOf(provider), toQuery(query)),
    setStatus: (id, status, ctx) => send("POST", e.provider(id, "status"), provider, ctx, { status }),
    categories: () => get(e.serviceCategories, arrayOf(category)),
    saveCategory: (input, ctx) => send("PUT", e.serviceCategory(input.id), category, ctx, { ...input }),
    services: (query) => get(e.services, pageOf(service), toQuery(query)),
    setServiceStatus: (id, status, ctx) => send("POST", e.service(id, "status"), service, ctx, { status }),
    updateService: (id, patch, ctx) => send("PATCH", e.service(id), service, ctx, { ...patch }),
  },
  reports: {
    exportCsv: async (name, from, to) => parse(shaped<{ csv: string }>("csv"), await apiRequest(e.report(name), { query: { from, to } })).csv,
  },
  exports: {
    create: (request, ctx) => send("POST", e.exports, exportJob, ctx, { ...request }),
    get: (id) => getOrNull(e.exportJob(id), exportJob),
    download: (id, ctx) => send("POST", e.exportJob(id, "download"), shaped<ExportDownload>("url", "expiresAt"), ctx),
  },
  // The backend writes its own audit entry for every refused request.
  recordDenied: async () => undefined,
};
