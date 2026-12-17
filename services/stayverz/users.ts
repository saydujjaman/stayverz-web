import "server-only";

/*
 * File: services/stayverz/users.ts — the admin console's Users area on the Stayverz API (web Sprint 2).
 *
 * Why: hosts, guests, a member's profile, their identity check (KYC) and the staff actions on them move from
 * sample data to the real API. This adapter fills the console's `users` contract (services/admin-contract.ts)
 * so the existing screens keep working; only the parts the API has are live (see "Not live yet" below).
 *
 * API endpoints used:
 *   GET   /v1/admin/users                      list: role host|guest, status, identity check, search, sort, page
 *   GET   /v1/admin/users/:id                  one member: summary, latest identity check, staff note
 *   POST  /v1/admin/users                      open an account (the person sets a password via "Forgot password")
 *   PATCH /v1/admin/users/:id                  correct name, phone, city, address, staff note (with a reason)
 *   POST  /v1/admin/users/:id/suspend          suspend (signs them out) — also used for "block"
 *   POST  /v1/admin/users/:id/reactivate       let a suspended member sign in again
 *   POST  /v1/admin/users/:id/password-reset   send "set a new password" instructions
 *   GET   /v1/admin/verifications/:id          the identity check with NID number and picture links (audited)
 *   POST  /v1/admin/verifications/:id/approve  accept the waiting identity check
 *   POST  /v1/admin/verifications/:id/reject   refuse it with a reason the member sees
 *
 * Mapping to the console's words:
 *   status   API active → active, pending (sign-up not finished) → invited, suspended → suspended, deleted → blocked
 *   role     host = has a listing (or added as a host / service provider); guest = everyone else not staff;
 *            web Sprint 18: also provider and co-host (API roles provider, cohost)
 *   money    paisa → taka
 * Not live yet (kept out on purpose, the screens hide them): co-host links, profile photos, "unverify".
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { AdminService } from "@/services/admin-contract";
import type {
  AccountStatus,
  AdminUser,
  AdminUserDetail,
  BulkResult,
  DocumentAccess,
  IdentityDocument,
  ListQuery,
  MutationContext,
  Page,
  UserInput,
  UserPatch,
  VerificationStatus,
} from "@/types/admin";
import { list, num, obj, str, strOrNull, taka, type Json } from "./parse";

type UsersService = AdminService["users"];

// ---------------------------------------------------------------- reading

const STATUS_FROM_API: Record<string, AccountStatus> = { active: "active", pending: "invited", suspended: "suspended", deleted: "blocked" };
const STATUS_TO_API: Partial<Record<string, string>> = { active: "active", invited: "pending", suspended: "suspended", blocked: "deleted" };
const VERIFICATIONS = ["unverified", "pending", "verified", "rejected"] as const;
const SORTS = ["joinedAt", "name", "lastActiveAt", "listingsCount", "bookingsCount", "earnings", "spent"] as const;

/** One API member summary → the console's AdminUser. */
function toUser(row: unknown): AdminUser {
  const u = obj(row);
  const verification = str(u.verification) as VerificationStatus;
  return {
    id: str(u.id),
    name: str(u.displayName),
    email: str(u.email),
    phone: strOrNull(u.phone),
    role: u.isHost === true ? "host" : "guest",
    status: STATUS_FROM_API[str(u.status)] ?? "active",
    verification: VERIFICATIONS.includes(verification) ? verification : "unverified",
    city: str(u.city),
    address: strOrNull(u.address),
    joinedAt: str(u.createdAt),
    lastActiveAt: strOrNull(u.lastLoginAt),
    listingsCount: num(u.listingsCount),
    bookingsCount: num(u.bookingsCount),
    earnings: taka(u.earningsPaisa),
    spent: taka(u.spentPaisa),
    avatarUrl: null,
    // web Sprint 18 (API Sprint 62): account type and co-hosting, for the Users page's type chips
    accountType: u.accountType === "host" || u.accountType === "service_provider" ? u.accountType : "guest",
    cohostListings: num(u.cohostListings),
  };
}

/** API identity-check status → the console's document status. */
const DOC_STATUS: Record<string, VerificationStatus> = { pending: "pending", verified: "verified", rejected: "rejected", cancelled: "unverified" };

/** The documents of the latest identity check (front, back and, if sent, selfie). Numbers stay masked here. */
function documentsOf(check: Json | null): IdentityDocument[] {
  if (!check) return [];
  const base = { status: DOC_STATUS[str(check.status)] ?? "pending", uploadedAt: str(check.submittedAt), maskedNumber: `••••••${str(check.documentLast4)}` };
  const id = str(check.id);
  return [
    { id: `${id}:front`, kind: "nid_front", ...base },
    { id: `${id}:back`, kind: "nid_back", ...base },
    ...(check.hasSelfie === true ? [{ id: `${id}:selfie`, kind: "selfie" as const, ...base, maskedNumber: null }] : []),
  ];
}

/** The console's list query → API query (statuses that are really identity-check states become that filter). */
function listQuery(query: ListQuery): Record<string, string | number | undefined> | null {
  // web Sprint 18: the Users page's tabs. co_host / cohost and provider are API roles since API Sprint 62;
  // "all" (no role) leaves staff out — they are listed under Staff & roles
  const ROLE_TO_API: Record<string, string> = { host: "host", guest: "guest", co_host: "cohost", cohost: "cohost", provider: "provider" };
  const role = query.role ? ROLE_TO_API[query.role] : undefined;
  const status = query.status ?? "";
  const isCheck = (VERIFICATIONS as readonly string[]).includes(status);
  const [sortKey, sortDir] = (query.sort ?? "").split(":");
  const sort = (SORTS as readonly string[]).includes(sortKey ?? "") ? sortKey : undefined;
  const q = query.q?.trim();
  return {
    page: query.page,
    pageSize: Math.min(Math.max(query.pageSize, 1), 100),
    role,
    staff: role ? undefined : "false",
    status: !isCheck && status ? STATUS_TO_API[status] : undefined,
    verification: isCheck ? status : undefined,
    q: q && q.length >= 2 ? q.slice(0, 100) : undefined,
    sort,
    dir: query.dir ?? (sortDir === "asc" || sortDir === "desc" ? sortDir : undefined),
  };
}

const usersList: UsersService["list"] = async (query) => {
  const params = listQuery(query);
  if (!params) return { items: [], total: 0, page: query.page, pageSize: query.pageSize };
  const body = obj(await apiRequest("/v1/admin/users", { query: params }));
  return { items: list(body.items).map(toUser), total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize) } satisfies Page<AdminUser>;
};

/** GET /v1/admin/users/:id, kept raw for the actions that need the latest identity check. */
async function fetchMember(id: string): Promise<Json | null> {
  try {
    return obj(await apiRequest(`/v1/admin/users/${encodeURIComponent(id)}`));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

const usersGet: UsersService["get"] = async (id) => {
  const body = await fetchMember(id);
  if (!body) return null;
  const check = body.latestVerification ? obj(body.latestVerification) : null;
  return {
    ...toUser(body.summary),
    adminNotes: strOrNull(body.staffNote),
    documents: documentsOf(check),
    coHosts: [],
  } satisfies AdminUserDetail;
};

// ---------------------------------------------------------------- changes

/** The reason sent to the API: the staff member's words, or a plain default where the console asks none. */
const reasonOf = (ctx: MutationContext, fallback: string) => (ctx.reason && ctx.reason.trim().length >= 5 ? ctx.reason.trim() : fallback);

const usersCreate: UsersService["create"] = async (input: UserInput, ctx) => {
  const body = await apiRequest("/v1/admin/users", {
    method: "POST",
    body: {
      displayName: input.name,
      email: input.email,
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.city ? { city: input.city } : {}),
      ...(input.address ? { address: input.address } : {}),
      ...(input.adminNotes ? { staffNote: input.adminNotes } : {}),
      reason: reasonOf(ctx, "Account opened in the admin console"),
    },
  });
  return toUser(body);
};

const usersUpdate: UsersService["update"] = async (id, patch: UserPatch, ctx) => {
  const body = await apiRequest(`/v1/admin/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { displayName: patch.name, phone: patch.phone ?? "", city: patch.city ?? "", address: patch.address ?? "", reason: reasonOf(ctx, "Details corrected in the admin console") },
  });
  return toUser(body);
};

/** Suspend (also for "block": the API has one way to stop an account) or reactivate. */
const usersSetStatus: UsersService["setStatus"] = async (id, status, ctx) => {
  const path = status === "active" ? "reactivate" : "suspend";
  await apiRequest(`/v1/admin/users/${encodeURIComponent(id)}/${path}`, { method: "POST", body: { reason: reasonOf(ctx, "Reactivated in the admin console") } });
  const user = await usersGet(id);
  if (!user) throw new ApiError("not_found", "", 404);
  return user;
};

/** Accept or refuse the waiting identity check. "Unverify" has no API yet. */
const usersSetVerification: UsersService["setVerification"] = async (id, status, ctx) => {
  if (status === "unverified") throw new ApiError("conflict", "", 409, {}, "UNVERIFY_NOT_AVAILABLE");
  const body = await fetchMember(id);
  if (!body) throw new ApiError("not_found", "", 404);
  const check = body.latestVerification ? obj(body.latestVerification) : null;
  if (!check || str(check.status) !== "pending") throw new ApiError("conflict", "", 409, {}, "NO_PENDING_CHECK");
  const checkId = encodeURIComponent(str(check.id));
  if (status === "verified") await apiRequest(`/v1/admin/verifications/${checkId}/approve`, { method: "POST" });
  else await apiRequest(`/v1/admin/verifications/${checkId}/reject`, { method: "POST", body: { reason: reasonOf(ctx, "The documents could not be accepted") } });
  const user = await usersGet(id);
  if (!user) throw new ApiError("not_found", "", 404);
  return user;
};

/** Opens the latest identity check (the API records every view) and returns short-lived picture links. */
const usersAccessDocuments: UsersService["accessDocuments"] = async (id) => {
  const member = await fetchMember(id);
  const latest = member?.latestVerification ? obj(member.latestVerification) : null;
  if (!latest) throw new ApiError("not_found", "", 404, {}, "NO_DOCUMENTS");
  const check = obj(await apiRequest(`/v1/admin/verifications/${encodeURIComponent(str(latest.id))}`));
  const images = obj(check.images);
  const docs = documentsOf(latest);
  const urls: Record<string, string> = { nid_front: str(images.front), nid_back: str(images.back), selfie: str(images.selfie) };
  const expires = new URL(urls.nid_front || "http://x.invalid").searchParams.get("exp");
  return {
    documents: docs.filter((doc) => urls[doc.kind]).map((doc) => ({ ...doc, url: urls[doc.kind]! })),
    nidNumber: strOrNull(check.nidNumber),
    expiresAt: expires ? new Date(Number(expires) * 1000).toISOString() : new Date(Date.now() + 10 * 60_000).toISOString(),
  } satisfies DocumentAccess;
};

const usersSendPasswordReset: UsersService["sendPasswordReset"] = async (id, ctx) => {
  const body = obj(await apiRequest(`/v1/admin/users/${encodeURIComponent(id)}/password-reset`, { method: "POST", body: { reason: reasonOf(ctx, "Password help requested") } }));
  return { sentTo: str(body.sentTo) };
};

/** Each member on its own; one failure never stops the rest. */
const usersBulkVerification: UsersService["bulkVerification"] = async (ids, status, ctx) => {
  const results: BulkResult[] = [];
  for (const id of ids) {
    try {
      const user = await usersSetVerification(id, status, ctx);
      results.push({ id, label: user.name, ok: true, error: null });
    } catch (error) {
      const code = error instanceof ApiError ? error.apiCode : "";
      results.push({ id, label: id, ok: false, error: code === "NO_PENDING_CHECK" ? "no_documents" : error instanceof ApiError && error.status === 404 ? "not_found" : "wrong_status" });
    }
  }
  return results;
};

/** Co-hosts are not on the API yet: refused with a clear code (the co-host tab is hidden while users are live). */
const notYet = async (): Promise<never> => {
  throw new ApiError("conflict", "", 409, {}, "COHOSTS_NOT_AVAILABLE");
};

/** The live `users` part of the admin service. */
export const stayverzUsers: UsersService = {
  list: usersList,
  get: usersGet,
  create: usersCreate,
  update: usersUpdate,
  setStatus: usersSetStatus,
  setVerification: usersSetVerification,
  accessDocuments: usersAccessDocuments,
  sendPasswordReset: usersSendPasswordReset,
  setCoHost: notYet,
  createCoHost: notYet,
  bulkVerification: usersBulkVerification,
};
