import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse, type Validator } from "@/lib/api/schema";
import type { QueryValue } from "@/lib/api/types";
import type { IsoDate } from "@/lib/dates/iso-date";
import type {
  CalendarGrid,
  ChatInboxItem,
  TwoFactorEnrollment,
  BookingQuote,
  AdminRoleTemplate,
  TwoFactorStatus,
  AdminActivity,
  BulkResult,
  ListingConfig,
  SearchHit,
  AdminAccount,
  AdminLanguageRow,
  AdminListing,
  AdminReservation,
  AdminUser,
  AdminUserDetail,
  AuditEntry,
  BlogLocale,
  BlogPost,
  ConversationMessage,
  ConversationSummary,
  Coupon,
  ListQuery,
  MutationContext,
  Offer,
  Page,
  Payout,
  PlatformSettings,
  PublicBlogPost,
  Refund,
  SupportTicket,
  SupportTicketDetail,
  TicketMessage,
  Transaction,
} from "@/types/admin";
import type { AdminService, PublicBlogService } from "../admin-contract";

/*
 * Admin console over the Node.js API (PROPOSED endpoints, docs/ADMIN_API_CONTRACT.md).
 * Responses are checked for their identifying keys at the boundary; a drifted
 * contract fails loudly with a 502 instead of rendering half a record. The
 * backend enforces permissions and writes the audit log: this adapter only
 * sends the reason.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A record that has at least these keys. */
function shaped<T>(...keys: string[]): Validator<T> {
  return (value): value is T => isRecord(value) && keys.every((key) => key in value);
}

function pageOf<T>(item: Validator<T>): Validator<Page<T>> {
  return (value): value is Page<T> =>
    isRecord(value) && Array.isArray(value.items) && value.items.every((entry) => item(entry)) && typeof value.total === "number";
}

function toQuery(query: ListQuery): Record<string, QueryValue> {
  return { ...query };
}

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

const ok: Validator<unknown> = (value): value is unknown => value !== undefined;
const user = shaped<AdminUser>("id", "role", "status");
const userDetail = shaped<AdminUserDetail>("id", "role", "documents");
const listing = shaped<AdminListing>("id", "hostId", "status");
const reservation = shaped<AdminReservation>("id", "code", "status");
const transaction = shaped<Transaction>("id", "reference", "type");
const payout = shaped<Payout>("id", "hostId", "status");
const refund = shaped<Refund>("id", "reservationId", "status");
const coupon = shaped<Coupon>("id", "code", "type");
const offer = shaped<Offer>("id", "title", "enabled");
const post = shaped<BlogPost>("id", "slug", "locale", "seo");
const publicPost = shaped<PublicBlogPost>("id", "slug", "locale", "seo", "translations");
const ticket = shaped<SupportTicket>("id", "number", "status");
const ticketDetail = shaped<SupportTicketDetail>("id", "messages", "notes");
const message = shaped<TicketMessage>("id", "body");
const conversation = shaped<ConversationSummary>("id", "hostId", "guestId");
const conversationMessage = shaped<ConversationMessage>("id", "sender", "body");
const account = shaped<AdminAccount>("id", "email", "permissions");
const auditEntry = shaped<AuditEntry>("id", "action", "actor");
const roleTemplate = shaped<AdminRoleTemplate>("id", "name", "permissions");
const settings = shaped<PlatformSettings>("commission", "booking", "security");
const language = shaped<AdminLanguageRow>("code", "enabled", "coverage");
const bulk = arrayOf(shaped<BulkResult>("id", "ok", "error"));
const listingConfig = shaped<ListingConfig>("homeTypes", "amenityGroups", "pricing", "customFields");
const a = endpoints.admin;

export const httpAdminService: AdminService = {
  me: () => get(a.me, shaped("id", "role", "permissions")),
  overview: () => get(a.overview, shaped("users", "listings", "finance")),
  users: {
    list: (query) => get(a.users, pageOf(user), toQuery(query)),
    get: (id) => getOrNull(a.user(id), userDetail),
    create: (input, ctx) => send("POST", a.users, user, ctx, { ...input }),
    update: (id, patch, ctx) => send("PATCH", a.user(id), user, ctx, { ...patch }),
    setStatus: (id, status, ctx) => send("PUT", a.userPart(id, "status"), user, ctx, { status }),
    setVerification: (id, status, ctx) => send("PUT", a.userPart(id, "verification"), user, ctx, { status }),
    accessDocuments: (id, ctx) => send("POST", a.userPart(id, "documents/access"), shaped("documents", "expiresAt"), ctx),
    sendPasswordReset: (id, ctx) => send("POST", a.userPart(id, "password-reset"), shaped("sentTo"), ctx),
    setCoHost: (hostId, coHostId, scope, ctx, listingIds) =>
      scope
        ? send("PUT", a.coHost(hostId, coHostId), arrayOf(shaped("hostId", "coHostId")), ctx, { scope, ...(listingIds ? { listingIds } : {}) })
        : send("DELETE", a.coHost(hostId, coHostId), arrayOf(shaped("hostId", "coHostId")), ctx),
    createCoHost: (hostId, input, scope, ctx, listingIds) => send("POST", `${a.hostPart(hostId)}/co-hosts`, user, ctx, { ...input, scope, listingIds: listingIds ?? [] }),
    bulkVerification: (ids, status, ctx) => send("POST", `${a.users}/bulk/verification`, bulk, ctx, { ids, status }),
  },
  listings: {
    list: (query) => get(a.listings, pageOf(listing), toQuery(query)),
    get: (id) => getOrNull(a.listing(id), listing),
    create: (hostId, input, ctx) => send("POST", a.listings, listing, ctx, { ...input, hostId }),
    update: (id, input, ctx) => send("PUT", a.listing(id), listing, ctx, { ...input }),
    setStatus: (id, status, ctx) => send("PUT", a.listingPart(id, "status"), listing, ctx, { status }),
    bulkStatus: (ids, status, ctx) => send("POST", `${a.listings}/bulk/status`, bulk, ctx, { ids, status }),
    requestChanges: (id, ctx) => send("POST", a.listingPart(id, "request-changes"), listing, ctx, {}),
    setVisibility: (id, visibility, ctx) => send("PUT", a.listingPart(id, "visibility"), listing, ctx, { visibility }),
    availability: (id, from, to) => get(a.listingPart(id, "availability"), shaped("blocked", "booked"), { from, to }),
    setAvailability: (id, dates, blocked, ctx) => send("PUT", a.listingPart(id, "availability"), shaped("blocked", "booked"), ctx, { dates, blocked }),
  },
  calendar: {
    month: (query) => get(`${a.calendar}`, shaped<CalendarGrid>("month", "days", "rows"), { month: query.month, q: query.q, address: query.address, phone: query.phone, city: query.city, hostId: query.hostId, filter: query.filter, from: query.from, to: query.to, page: query.page, pageSize: query.pageSize }),
    setPrices: (listingId, dates, price, ctx) => send("PUT", a.listingPart(listingId, "prices"), shaped<{ changed: number; skipped: IsoDate[] }>("changed", "skipped"), ctx, { dates, price }),
  },
  reservations: {
    list: (query) => get(a.reservations, pageOf(reservation), toQuery(query)),
    get: (id) => getOrNull(a.reservation(id), reservation),
    setStatus: (id, status, ctx) => send("PUT", `${a.reservation(id)}/status`, reservation, ctx, { status }),
    quote: async (request) => parse(shaped<BookingQuote>("nights", "total", "problems"), await apiRequest(`${a.reservations}/quote`, { method: "POST", body: { ...request } })),
    createForGuest: (input, ctx) => send("POST", `${a.reservations}/for-guest`, reservation, ctx, { ...input }),
    setPayment: (id, status, ctx) => send("PUT", `${a.reservation(id)}/payment`, reservation, ctx, { status }),
  },
  finance: {
    overview: () => get(a.financeOverview, shaped("gross", "monthly", "commissionSettings")),
    transactions: (query) => get(a.transactions, pageOf(transaction), toQuery(query)),
    transaction: (id) => getOrNull(a.transaction(id), transaction),
    payouts: (query) => get(a.payouts, pageOf(payout), toQuery(query)),
    setPayoutStatus: (id, status, ctx) => send("PUT", a.payoutStatus(id), payout, ctx, { status }),
    refunds: (query) => get(a.refunds, pageOf(refund), toQuery(query)),
    decideRefund: (id, decision, ctx) => send("POST", a.refundDecision(id), refund, ctx, { decision }),
    setCommission: (value, ctx) => send("PUT", a.commission, shaped("hostCommissionRate"), ctx, { ...value }),
    exportCsv: async (report, query) => {
      const data = await apiRequest(a.financeExport(report), { query: toQuery(query) });
      return parse(shaped<{ csv: string }>("csv"), data).csv;
    },
  },
  coupons: {
    list: (query) => get(a.coupons, pageOf(coupon), toQuery(query)),
    get: (id) => getOrNull(a.coupon(id), coupon),
    usage: (id) => get(`${a.coupon(id)}/usage`, arrayOf(shaped("id", "reservationCode"))),
    save: (id, input, ctx) => (id ? send("PUT", a.coupon(id), coupon, ctx, { ...input }) : send("POST", a.coupons, coupon, ctx, { ...input })),
    setActive: (id, active, ctx) => send("PUT", `${a.coupon(id)}/active`, coupon, ctx, { active }),
    remove: async (id, ctx) => {
      await send("DELETE", a.coupon(id), ok, ctx);
    },
    codeAvailable: async (code, excludeId) => parse(shaped<{ available: boolean }>("available"), await apiRequest(a.couponCodeCheck, { query: { code, excludeId: excludeId ?? undefined } })).available,
  },
  offers: {
    list: (query) => get(a.offers, pageOf(offer), toQuery(query)),
    get: (id) => getOrNull(a.offer(id), offer),
    save: (id, input, ctx) => (id ? send("PUT", a.offer(id), offer, ctx, { ...input }) : send("POST", a.offers, offer, ctx, { ...input })),
    setEnabled: (id, enabled, ctx) => send("PUT", `${a.offer(id)}/enabled`, offer, ctx, { enabled }),
    remove: async (id, ctx) => {
      await send("DELETE", a.offer(id), ok, ctx);
    },
  },
  blog: {
    list: (query) => get(a.posts, pageOf(post), toQuery(query)),
    get: (id) => getOrNull(a.post(id), post),
    // Package 2: baseVersion (409 stale_version) and autosave (no audit entry, coalesced revision) ride along with the article.
    save: (id, input, ctx, options = {}) => (id ? send("PUT", a.post(id), post, ctx, { ...input, baseVersion: options.baseVersion, autosave: options.autosave ?? false }) : send("POST", a.posts, post, ctx, { ...input })),
    setStatus: (id, status, publishAt, ctx) => send("PUT", `${a.post(id)}/status`, post, ctx, { status, publishAt }),
    remove: async (id, ctx) => {
      await send("DELETE", a.post(id), ok, ctx);
    },
    taxonomy: () => get(a.blogTaxonomy, shaped("categories", "authors", "tags")),
    saveCategory: (category, ctx) => send("PUT", `${a.blogTaxonomy}/categories/${encodeURIComponent(category.id || "new")}`, shaped("id", "slug"), ctx, { ...category }),
    saveAuthor: (author, ctx) => send("PUT", `${a.blogTaxonomy}/authors/${encodeURIComponent(author.id || "new")}`, shaped("id", "name"), ctx, { ...author }),
    slugAvailable: async (slug, locale, excludeId) => parse(shaped<{ available: boolean }>("available"), await apiRequest(a.slugCheck, { query: { slug, locale, excludeId: excludeId ?? undefined } })).available,
  },
  support: {
    tickets: (query) => get(a.tickets, pageOf(ticket), toQuery(query)),
    ticket: (id) => getOrNull(a.ticket(id), ticketDetail),
    reply: (id, body, ctx) => send("POST", `${a.ticket(id)}/messages`, message, ctx, { body }),
    addNote: (id, body, ctx) => send("POST", `${a.ticket(id)}/notes`, message, ctx, { body }),
    update: (id, patch, ctx) => send("PATCH", a.ticket(id), ticket, ctx, { ...patch }),
    conversations: (query) => get(a.conversations, pageOf(conversation), toQuery(query)),
    openConversation: (id, ctx) => send("POST", `${a.conversation(id)}/access`, shaped("conversation", "messages"), ctx),
    replyConversation: (id, body, ctx) => send("POST", `${a.conversation(id)}/messages`, conversationMessage, ctx, { body }),
    moderateConversation: (id, status, ctx) => send("PUT", `${a.conversation(id)}/status`, conversation, ctx, { status }),
    moderateMessage: (id, messageId, hidden, ctx) => send("PUT", `${a.conversation(id)}/messages/${encodeURIComponent(messageId)}/visibility`, conversationMessage, ctx, { hidden }),
    inbox: (query) => get(`${a.conversations}/inbox`, arrayOf(shaped<ChatInboxItem>("id", "status")), { q: query.q, filter: query.filter, preview: query.withPreview }),
    conversationUpdates: (id, since) => get(`${a.conversation(id)}/messages`, shaped<{ conversation: ConversationSummary; messages: ConversationMessage[] }>("conversation", "messages"), { since }),
    markConversationRead: async (id) => {
      await apiRequest(`${a.conversation(id)}/read`, { method: "POST" });
    },
    setIntervention: (id, on, ctx) => send("PUT", `${a.conversation(id)}/intervention`, conversation, ctx, { on }),
    sendSupportMessage: (id, body, attachments, ctx) => send("POST", `${a.conversation(id)}/support-messages`, conversationMessage, ctx, { body, attachments }),
    addConversationNote: (id, body, ctx) => send("POST", `${a.conversation(id)}/notes`, conversationMessage, ctx, { body }),
    setMessaging: (id, suspended, ctx) => send("PUT", `${a.conversation(id)}/messaging`, conversation, ctx, { suspended }),
    resolveReport: (id, ctx) => send("POST", `${a.conversation(id)}/report/resolve`, conversation, ctx),
    conversationHistory: (id) => get(`${a.conversation(id)}/history`, arrayOf(shaped<AuditEntry>("id", "action"))),
  },
  settings: {
    get: () => get(a.settings, settings),
    save: (section, values, ctx) => send("PUT", `${a.settings}/${section}`, settings, ctx, { values }),
    theme: () => get(a.theme, shaped("primary", "accent")),
    saveTheme: (value, ctx) => send("PUT", a.theme, shaped("primary", "accent"), ctx, { ...value }),
    languages: () => get(endpoints.adminLanguages.list, arrayOf(language)),
    setLanguageEnabled: (code, enabled, ctx) => send("PUT", endpoints.adminLanguages.status(code), arrayOf(language), ctx, { enabled }),
    setDefaultLanguage: (code, ctx) => send("PUT", endpoints.adminLanguages.defaultLanguage, arrayOf(language), ctx, { code }),
    missingTranslations: (code) => get(endpoints.adminLanguages.missing(code), arrayOf(shaped("key", "english", "current"))),
    saveTranslation: async (code, key, text, ctx) => {
      await send("PATCH", endpoints.adminLanguages.dictionary(code), ok, ctx, { changes: { [key]: text } });
    },
  },
  listingConfig: {
    get: () => get(a.listingConfig, listingConfig),
    save: (input, ctx) => send("PUT", a.listingConfig, listingConfig, ctx, { ...input }),
  },
  search: (q, groups) => get(a.search, arrayOf(shaped<SearchHit>("group", "id", "href")), { q, groups: groups.join(",") }),
  admins: {
    list: () => get(a.accounts, arrayOf(account)),
    activity: () => get(`${a.accounts}/activity`, arrayOf(shaped<AdminActivity>("id", "actions30d"))),
    invite: (input, ctx) => send("POST", a.accounts, account, ctx, { ...input }),
    setPermissions: (id, permissions, ctx) => send("PUT", `${a.account(id)}/permissions`, account, ctx, { permissions }),
    setStatus: (id, status, ctx) => send("PUT", `${a.account(id)}/status`, account, ctx, { status }),
    setAccess: (id, access, ctx) => send("PUT", `${a.account(id)}/access`, account, ctx, { ...access }),
    templates: () => get(`${a.accounts}/templates`, arrayOf(roleTemplate)),
    saveTemplate: (id, input, ctx) => (id ? send("PUT", `${a.accounts}/templates/${encodeURIComponent(id)}`, roleTemplate, ctx, { ...input }) : send("POST", `${a.accounts}/templates`, roleTemplate, ctx, { ...input })),
    setTemplateActive: (id, active, ctx) => send("PUT", `${a.accounts}/templates/${encodeURIComponent(id)}/status`, roleTemplate, ctx, { active }),
    resetTwoFactor: (id, ctx) => send("DELETE", `${a.account(id)}/two-factor`, account, ctx, {}),
  },
  // The session comes from the request's auth; the mock-only session key is not sent.
  twoFactor: {
    status: () => get(a.twoFactor, shaped<TwoFactorStatus>("required", "enrolled", "verified")),
    enroll: async () => parse(shaped<TwoFactorEnrollment>("secret", "otpauthUri"), await apiRequest(`${a.twoFactor}/enrollment`, { method: "POST", body: {} })),
    verify: async (_user, _session, code) => parse(shaped<TwoFactorStatus>("required", "enrolled", "verified"), await apiRequest(`${a.twoFactor}/verify`, { method: "POST", body: { code } })),
    regenerateRecoveryCodes: async (_user, _session, code) => parse(shaped<TwoFactorStatus>("required", "enrolled", "verified"), await apiRequest(`${a.twoFactor}/recovery-codes`, { method: "POST", body: { code } })),
    disable: async (_user, _session, code) => parse(shaped<TwoFactorStatus>("required", "enrolled", "verified"), await apiRequest(a.twoFactor, { method: "DELETE", body: { code } })),
  },
  audit: {
    list: (query) => get(a.audit, pageOf(auditEntry), toQuery(query)),
  },
};

export const httpPublicBlogService: PublicBlogService = {
  posts: async (locale: BlogLocale) => parse(arrayOf(publicPost), await apiRequest(endpoints.blog.posts, { authenticated: false, locale })),
  post: async (slug, locale) => {
    try {
      return parse(publicPost, await apiRequest(endpoints.blog.post(slug), { authenticated: false, locale }));
    } catch (error) {
      if (isApiError(error) && error.code === "not_found") return null;
      throw error;
    }
  },
};
