import "server-only";

import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, effectivePermissions, SUPER_ADMIN_ONLY, withSplitPermissions } from "@/config/admin-permissions";
import { BUILT_IN_TEMPLATES } from "@/config/admin-role-templates";
import { createHash, randomBytes } from "node:crypto";
import { siteConfig } from "@/config/site";
import { newTotpSecret, otpauthUri, totpAt, verifyTotp } from "@/lib/auth/totp";
import { ApiError } from "@/lib/api/errors";
import { addDays, differenceInDays, eachDate, firstDayOfMonth, lastDayOfMonth, type IsoDate } from "@/lib/dates/iso-date";
import { couponState, omit, toCsv } from "@/lib/admin/format";
import en from "@/messages/en.json";
import bn from "@/messages/bn.json";
import { loadSnapshot, restoreArray, restoreMap, restoreObject, saveSnapshot } from "@/mocks/persist";
import { isPayoutHeld } from "./admin-ops";
import { currentListingConfig, replaceListingConfig } from "./listing-config-store";
import * as db from "@/mocks/admin/seed";
import { addRevision, cms } from "@/mocks/cms/store";
import { providers as seededProviders } from "@/mocks/admin/ops-seed";
import type {
  AdminPermission,
} from "@/config/admin-permissions";
import type { SessionUser } from "@/types/auth";
import type {
  CalendarRow,
  ChatFilter,
  ChatKind,
  ConversationMessage,
  ConversationSummary,
  CalendarStay,
  TwoFactorStatus,
  AdminReservation,
  BookingProblem,
  BookingQuote,
  GuestBookingRequest,
  AdminRoleTemplate,
  AdminListing,
  AdminUser,
  AuditChange,
  AuditEntry,
  AuditTargetType,
  BlogPost,
  BlogPostInput,
  BlogStatus,
  BulkError,
  BulkResult,
  ListingConfig,
  ListingModeration,
  SearchHit,
  ListQuery,
  MutationContext,
  Page,
  PlatformSettings,
  PublicBlogPost,
  Transaction,
} from "@/types/admin";
import type { AdminService, PublicBlogService } from "../admin-contract";

/*
 * In-memory admin data for development. Every mutation writes an audit entry
 * the way the backend will, so the audit screens behave like the real thing.
 */

let settings: PlatformSettings = structuredClone(db.DEFAULT_SETTINGS);

/** Allowed moderation moves; anything else is reported per record in a bulk action. */
const LISTING_MOVES: Record<ListingModeration, readonly ListingModeration[]> = {
  approved: ["pending", "rejected", "suspended"],
  rejected: ["pending"],
  suspended: ["approved"],
  pending: ["rejected", "suspended"],
  draft: [],
};

/** Why a listing can't take this status, or null when it can. */
function listingProblem(listing: AdminListing, status: ListingModeration): BulkError | null {
  if (listing.status === status) return "already";
  if (!LISTING_MOVES[status].includes(listing.status)) return "wrong_status";
  if (status === "approved") {
    if (listing.photos.length < Math.min(currentListingConfig().media.minPhotos, 3)) return "no_photos";
    if (listing.description.trim().length < 50) return "short_description";
    if (listing.nightlyPrice < currentListingConfig().pricing.minPrice || listing.nightlyPrice > currentListingConfig().pricing.maxPrice) return "price_out_of_range";
  }
  return null;
}

const SKIPPED = (id: string, label: string, error: BulkError): BulkResult => ({ id, label, ok: false, error });
const translationOverrides = new Map<string, Map<string, string>>();

/* Two-step sign-in (mock). Secrets stay here; only `twoFactorEnabled` is on the account. */
interface TwoFactorRecord {
  secret: string;
  /** null while the set-up waits for its first valid code. */
  enabledAt: string | null;
  failures: number;
  lockedUntil: string | null;
  /** sha256 of unused recovery codes. */
  recovery?: string[];
}

const hashCode = (code: string) => createHash("sha256").update(code.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
function newRecoveryCodes(entry: TwoFactorRecord): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codes = Array.from({ length: 8 }, () => {
    const bytes = randomBytes(8);
    const raw = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  });
  entry.recovery = codes.map(hashCode);
  return codes;
}

/** Checks an authenticator code or consumes a recovery code. */
function checkSecondFactor(entry: TwoFactorRecord, code: string): "totp" | "recovery" | null {
  if (/^\d{6}$/.test(code)) return verifyTotp(entry.secret, code) ? "totp" : null;
  const hash = hashCode(code);
  const index = entry.recovery?.indexOf(hash) ?? -1;
  if (index < 0) return null;
  entry.recovery!.splice(index, 1);
  return "recovery";
}
/** Nightly price overrides set from the admin calendar: listingId → date → price. */
const priceOverrides = new Map<string, Map<IsoDate, number>>();
const twoFactor = new Map<string, TwoFactorRecord>();
/** `adminId:sessionKey` → expiry (ms) of a verified session. */
const verifiedSessions = new Map<string, number>();
const VERIFIED_FOR_MS = 12 * 60 * 60_000;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
/** Bumped when permissions are split, so saved accounts get the new ones once. */
const PERMISSIONS_VERSION = 5;

const roleTemplates: AdminRoleTemplate[] = BUILT_IN_TEMPLATES.map((template) => ({
  id: template.id,
  name: template.name,
  nameBn: template.nameBn,
  description: template.description,
  permissions: [...template.permissions],
  active: true,
  builtIn: true,
  superAdmin: Boolean(template.superAdmin),
  updatedAt: "2026-11-25T00:00:00.000Z",
}));

/** Accounts saved before templates existed: link the template they match exactly, else keep them custom. */
function linkTemplates(): void {
  for (const account of db.adminAccounts) {
    if (account.templateId !== undefined) continue;
    if (account.role === "super_admin") {
      account.templateId = "tpl_super_admin";
      account.overrides = { granted: [], revoked: [] };
      continue;
    }
    const mine = new Set(account.permissions);
    const match = roleTemplates.find((template) => !template.superAdmin && template.permissions.length === mine.size && template.permissions.every((permission) => mine.has(permission)));
    account.templateId = match?.id ?? null;
    account.overrides = match ? { granted: [], revoked: [] } : { granted: [...account.permissions], revoked: [] };
  }
}
let sequence = 1000;
const nextId = (prefix: string) => `${prefix}_${(sequence += 1).toString(36)}`;
const now = () => new Date().toISOString();

/* Mock persistence: every mutation writes an audit entry, which saves a snapshot (mocks/persist.ts). */
const SNAPSHOT = "admin";
function snapshot() {
  return {
    sequence, settings, theme: db.theme, translationOverrides,
    users: db.users, documents: db.documents, coHostLinks: db.coHostLinks, listings: db.listings, blockedDates: db.blockedDates,
    reservations: db.reservations, transactions: db.transactions, refunds: db.refunds, payouts: db.payouts,
    coupons: db.coupons, couponUsage: db.couponUsage, offers: db.offers,
    blogCategories: db.blogCategories, blogAuthors: db.blogAuthors, blogPosts: db.blogPosts,
    tickets: db.tickets, conversationMessages: db.conversationMessages, conversations: db.conversations,
    languages: db.languages, adminAccounts: db.adminAccounts, audit: db.audit,
    twoFactor, verifiedSessions, permissionsVersion: PERMISSIONS_VERSION, roleTemplates, priceOverrides,
  };
}
(() => {
  const saved = loadSnapshot(SNAPSHOT);
  if (!saved) return;
  if (typeof saved.sequence === "number") sequence = saved.sequence;
  if (saved.settings) settings = saved.settings as PlatformSettings;
  restoreObject(db.theme, saved.theme);
  restoreMap(translationOverrides, saved.translationOverrides);
  for (const [key, target] of [
    ["users", db.users], ["coHostLinks", db.coHostLinks], ["listings", db.listings], ["reservations", db.reservations],
    ["transactions", db.transactions], ["refunds", db.refunds], ["payouts", db.payouts], ["coupons", db.coupons], ["offers", db.offers],
    ["blogCategories", db.blogCategories], ["blogAuthors", db.blogAuthors], ["blogPosts", db.blogPosts], ["tickets", db.tickets],
    ["conversations", db.conversations], ["languages", db.languages], ["adminAccounts", db.adminAccounts], ["audit", db.audit],
  ] as const) restoreArray<unknown>(target as unknown[], saved[key]);
  restoreMap(db.documents, saved.documents);
  restoreMap(db.blockedDates, saved.blockedDates);
  restoreMap(db.couponUsage, saved.couponUsage);
  restoreMap(db.conversationMessages, saved.conversationMessages);
  restoreMap(twoFactor, saved.twoFactor);
  restoreMap(priceOverrides, saved.priceOverrides);
  restoreMap(verifiedSessions, saved.verifiedSessions);
  restoreArray<unknown>(roleTemplates as unknown[], saved.roleTemplates);
  if (saved.permissionsVersion !== PERMISSIONS_VERSION) for (const account of db.adminAccounts) account.permissions = withSplitPermissions(account.permissions);
  // Package 2 fields for articles saved before the CMS upgrade.
  for (const post of db.blogPosts as Partial<BlogPost>[]) {
    post.document ??= null;
    post.featured ??= false;
    post.version ??= 1;
    post.hasUnpublishedChanges ??= false;
    post.updatedBy ??= null;
    post.publishedBy ??= null;
  }
})();
linkTemplates();
// Live articles without a public copy (seed data, or saved before the CMS upgrade) publish their current content.
for (const post of db.blogPosts) if ((post.status === "published" || post.status === "scheduled") && !cms.publishedArticles.has(post.id)) cms.publishedArticles.set(post.id, articleInput(post));
upgradeChats();
addBookingNotices();

/**
 * Older stores have host/guest chats only, all stamped with one time. Adds the
 * inbox fields, spreads the seeded messages over the day before, and adds a
 * host, a guest and a provider support conversation. Runs once per store.
 */
function upgradeChats(): void {
  if (db.conversations.some((conversation) => conversation.kind)) return;
  for (const conversation of db.conversations) {
    const reservation = db.reservations.find((item) => `cnv_${item.id}` === conversation.id);
    conversation.kind = "booking";
    conversation.bookingCode = reservation?.code ?? null;
    conversation.messagingSuspended = false;
    conversation.intervention = false;
    const messages = db.conversationMessages.get(conversation.id) ?? [];
    const end = Date.parse(conversation.lastMessageAt);
    messages.forEach((message, index) => {
      message.at = new Date(end - (messages.length - 1 - index) * 47 * 60_000).toISOString();
    });
    conversation.unread = conversation.status === "archived" ? 0 : Math.min(2, messages.length);
  }
  const host = db.users.find((user) => user.role === "host");
  const guest = db.users.find((user) => user.role === "guest");
  const provider = seededProviders[0];
  const stamp = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  const support: { kind: ChatKind; party: NonNullable<ConversationSummary["party"]>; lines: [ConversationMessage["sender"], string, number][] }[] = [];
  if (host) support.push({ kind: "host_support", party: { id: host.id, name: host.name, role: "host" }, lines: [["host", "Hello, my payout for last week has not arrived yet. Can you check?", 30], ["support", "Thanks for writing. We are checking the payout batch now.", 29], ["host", "Thank you. The guest checked out on Friday.", 5]] });
  if (guest) support.push({ kind: "guest_support", party: { id: guest.id, name: guest.name, role: "guest" }, lines: [["guest", "The host is not answering and I arrive tomorrow. What should I do?", 3], ["guest", "Booking photo attached.", 2]] });
  if (provider) support.push({ kind: "provider_support", party: { id: provider.id, name: provider.name, role: "provider" }, lines: [["provider", "Can I change the cleaning slot for Saturday to 2 PM?", 26], ["support", "Yes, the host agreed. It is updated.", 25]] });
  for (const item of support) {
    const id = nextId("cnv");
    const messages: ConversationMessage[] = item.lines.map(([sender, body, hours], index) => ({
      id: `${id}_${index + 1}`,
      sender,
      senderName: sender === "support" ? "Stayverz Support" : item.party.name,
      body,
      at: stamp(hours),
      hidden: false,
      flags: [],
      ...(body.includes("attached") ? { attachments: [{ name: "booking-confirmation.jpg", kind: "image" as const, url: null, size: 184_000 }] } : {}),
    }));
    db.conversationMessages.set(id, messages);
    db.conversations.push({
      id,
      hostId: item.party.role === "host" ? item.party.id : "",
      hostName: item.party.role === "host" ? item.party.name : "",
      guestId: item.party.role === "guest" ? item.party.id : "",
      guestName: item.party.role === "guest" ? item.party.name : "",
      listingTitle: "",
      status: "active",
      messageCount: messages.length,
      lastMessageAt: messages[messages.length - 1]!.at,
      flags: [],
      kind: item.kind,
      party: item.party,
      bookingCode: null,
      unread: messages.filter((message) => message.sender !== "support").length,
      messagingSuspended: false,
      intervention: item.kind !== "booking",
    });
  }
  persistAdminStore();
}

/** Adds a "booking confirmed" (or "requested") system notice at the start of each booking chat. Runs once per chat. */
function addBookingNotices(): void {
  let changed = false;
  for (const conversation of db.conversations) {
    const reservation = reservationOf(conversation);
    const messages = db.conversationMessages.get(conversation.id);
    if (!reservation || !messages || messages.some((message) => message.sender === "system" && message.body.startsWith("booking_"))) continue;
    const first = messages[0]?.at ?? conversation.lastMessageAt;
    messages.unshift({ id: `${conversation.id}_booking`, sender: "system", senderName: "Stayverz", body: reservation.status === "pending" ? "booking_requested" : "booking_confirmed", at: new Date(Date.parse(first) - 60_000).toISOString(), hidden: false, flags: [] });
    changed = true;
  }
  if (changed) persistAdminStore();
}

function reservationOf(conversation: ConversationSummary): AdminReservation | undefined {
  if (conversation.kind && conversation.kind !== "booking") return undefined;
  return db.reservations.find((item) => `cnv_${item.id}` === conversation.id);
}

/** The conversation with its reservation attached (computed, never stored). */
function withBooking(conversation: ConversationSummary): ConversationSummary {
  const reservation = reservationOf(conversation);
  return {
    ...conversation,
    booking: reservation ? { reservationId: reservation.id, listingId: reservation.listingId, checkIn: reservation.checkIn, checkOut: reservation.checkOut, nights: reservation.nights, guests: reservation.guests, status: reservation.status } : null,
  };
}

function chatLabel(conversation: ConversationSummary): string {
  return conversation.party ? `${conversation.party.name} ↔ Stayverz Support` : `${conversation.hostName} ↔ ${conversation.guestName}`;
}

function chatMatches(conversation: ConversationSummary, filter: ChatFilter | undefined): boolean {
  const kind = conversation.kind ?? "booking";
  switch (filter) {
    case "unread":
      return (conversation.unread ?? 0) > 0;
    case "host":
      return kind === "booking" || kind === "host_support";
    case "guest":
      return kind === "booking" || kind === "guest_support";
    case "provider":
      return kind === "provider_support";
    case "flagged":
      return conversation.status === "flagged";
    case "suspended":
      return conversation.messagingSuspended === true;
    default:
      return true;
  }
}

/** Mock sign-up (referral simulator): an active guest account, as the public registration would create. */
export function mockRegisterGuest(input: { name: string; email: string; phone: string }, ctx: MutationContext): AdminUser {
  if (db.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) conflict("email", "An account with this email already exists.");
  const user: AdminUser = { id: nextId("usr_guest"), name: input.name, email: input.email, phone: input.phone || null, role: "guest", status: "active", verification: "unverified", city: "Dhaka", joinedAt: now(), lastActiveAt: now(), listingsCount: 0, bookingsCount: 0, earnings: 0 };
  db.users.unshift(user);
  db.documents.set(user.id, []);
  record(ctx, "user.registered_mock", { type: "user", id: user.id, label: user.name }, { changes: [{ field: "email", from: "—", to: user.email }] });
  return structuredClone(user);
}

/** Mock realtime: a participant writes into a conversation (dev and QA only). */
export function simulateChatMessage(id: string): ConversationMessage {
  const conversation = find(db.conversations, id);
  if (conversation.messagingSuspended) conflict("messaging", "Messaging is suspended.");
  const kind = conversation.kind ?? "booking";
  const sender: ConversationMessage["sender"] = conversation.party?.role ?? (Math.random() < 0.5 ? "guest" : "host");
  const senderName = conversation.party?.name ?? (sender === "host" ? conversation.hostName : conversation.guestName);
  const lines = kind === "booking" ? ["Is early check-in possible?", "Thanks, see you soon!", "Could you share the parking details?"] : ["Any update on this?", "Thank you for the help.", "I have one more question."];
  const message: ConversationMessage = { id: nextId("cmsg"), sender, senderName, body: lines[Math.floor(Math.random() * lines.length)]!, at: now(), hidden: false, flags: [] };
  const thread = db.conversationMessages.get(id);
  if (thread) thread.push(message);
  else db.conversationMessages.set(id, [message]);
  conversation.messageCount += 1;
  conversation.lastMessageAt = message.at;
  conversation.unread = (conversation.unread ?? 0) + 1;
  persistAdminStore();
  return structuredClone(message);
}

/** Mock mode only: the code an authenticator would show right now, so testers can sign in. */
export function mockTwoFactorCode(adminId: string): string | null {
  const entry = twoFactor.get(adminId);
  return entry ? totpAt(entry.secret, Date.now()) : null;
}

/** Saves the mock store; called after every recorded mutation. */
export function persistAdminStore(): void {
  saveSnapshot(SNAPSHOT, snapshot);
}

/** Next id from the shared sequence (used by the operations mock too, so ids never collide). */
export function nextMockId(prefix: string): string {
  return nextId(prefix);
}

function notFound(): never {
  throw new ApiError("not_found", "", 404);
}

function conflict(field: string, message: string): never {
  throw new ApiError("validation", message, 422, { [field]: message });
}

function find<T extends { id: string }>(items: T[], id: string): T {
  return items.find((item) => item.id === id) ?? notFound();
}

const show = (value: unknown): string => (Array.isArray(value) ? value.join(", ") : value === null || value === undefined ? "—" : String(value));

/** Field-level differences between two versions of a record. */
export function diff<T extends object>(before: T, after: T): AuditChange[] {
  const changes: AuditChange[] = [];
  for (const key of Object.keys(after) as (keyof T & string)[]) {
    const from = JSON.stringify(before[key]);
    const to = JSON.stringify(after[key]);
    if (from !== to) changes.push({ field: key, from: show(before[key]), to: show(after[key]) });
  }
  return changes;
}

export function record(
  ctx: MutationContext,
  action: string,
  target: { type: AuditTargetType; id: string; label: string },
  options: { changes?: AuditChange[]; sensitive?: boolean; onBehalfOf?: { id: string; name: string } | null; outcome?: AuditEntry["outcome"] } = {},
): void {
  const entry: AuditEntry = {
    id: nextId("aud"),
    at: now(),
    actor: ctx.actor,
    action,
    targetType: target.type,
    targetId: target.id,
    targetLabel: target.label,
    onBehalfOf: options.onBehalfOf ?? null,
    reason: ctx.reason,
    sensitive: options.sensitive ?? false,
    changes: options.changes ?? [],
    ...(options.outcome ? { outcome: options.outcome } : {}),
  };
  db.audit.unshift(entry);
  persistAdminStore();
}

/** Filters may hold several values, comma-separated ("pending,approved"). */
export function oneIn(list: string | undefined, value: string): boolean {
  return list === undefined || list.split(",").includes(value);
}

export function matchesText(query: ListQuery, ...fields: (string | null | undefined)[]): boolean {
  const text = query.q?.trim().toLowerCase();
  if (!text) return true;
  return fields.some((field) => field?.toLowerCase().includes(text));
}

export function inRange(query: ListQuery, value: string): boolean {
  const day = value.slice(0, 10);
  return (!query.from || day >= query.from) && (!query.to || day <= query.to);
}

export function paginate<T>(items: T[], query: ListQuery, defaultSort?: keyof T & string): Page<T> {
  const key = (query.sort ?? defaultSort) as (keyof T & string) | undefined;
  const sorted = key
    ? [...items].sort((a, b) => {
        const left = a[key];
        const right = b[key];
        const order = typeof left === "number" && typeof right === "number" ? left - right : String(left ?? "").localeCompare(String(right ?? ""));
        return query.dir === "asc" ? order : -order;
      })
    : items;
  const start = (query.page - 1) * query.pageSize;
  return { items: sorted.slice(start, start + query.pageSize), total: items.length, page: query.page, pageSize: query.pageSize };
}

function filterTransactions(query: ListQuery): Transaction[] {
  return db.transactions.filter(
    (item) =>
      matchesText(query, item.reference, item.hostName, item.guestName, item.reservationCode) &&
      (!query.status || oneIn(query.status, item.status)) &&
      (!query.type || oneIn(query.type, item.type)) &&
      (!query.hostId || item.hostId === query.hostId) &&
      (!query.guestId || item.guestId === query.guestId) &&
      inRange(query, item.createdAt),
  );
}

function monthly() {
  const months = new Map<string, { gross: number; commission: number; refunds: number }>();
  for (const item of db.transactions) {
    if (item.status !== "succeeded") continue;
    const month = item.createdAt.slice(0, 7);
    const row = months.get(month) ?? { gross: 0, commission: 0, refunds: 0 };
    if (item.type === "booking_payment") {
      row.gross += item.amount;
      row.commission += item.commission;
    }
    if (item.type === "refund") row.refunds += -item.amount;
    months.set(month, row);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, row]) => ({ month, ...row }));
}

function financeTotals() {
  const succeeded = db.transactions.filter((item) => item.status === "succeeded");
  const sum = (type: Transaction["type"], field: "amount" | "commission") => succeeded.filter((item) => item.type === type).reduce((total, item) => total + item[field], 0);
  const paid = db.reservations.filter((item) => item.paymentStatus !== "pending");
  const serviceFees = paid.reduce((total, item) => total + item.serviceFee, 0);
  const commission = paid.reduce((total, item) => total + item.commission, 0);
  const refunds = -sum("refund", "amount");
  const cancellationCharges = sum("cancellation_charge", "amount");
  const payoutTotal = (status: string) => db.payouts.filter((item) => item.status === status).reduce((total, item) => total + item.amount, 0);
  return {
    gross: sum("booking_payment", "amount"),
    commission,
    serviceFees,
    net: commission + serviceFees + cancellationCharges,
    refunds,
    cancellationCharges,
    payoutsPending: payoutTotal("pending") + payoutTotal("processing"),
    payoutsCompleted: payoutTotal("completed"),
    payoutsFailed: payoutTotal("failed"),
    monthly: monthly(),
  };
}

function isDue(post: BlogPost, at = now()): boolean {
  if (post.status === "published") return true;
  return post.status === "scheduled" && post.publishAt !== null && post.publishAt <= at;
}

/** The fields an editor changes (a revision snapshot). */
function articleInput(post: BlogPost): BlogPostInput {
  return omit(post, ["id", "status", "publishAt", "publishedAt", "createdAt", "updatedAt", "version", "hasUnpublishedChanges", "updatedBy", "publishedBy"]);
}

/** The public copy: the content taken at the last publish, never the working copy. */
function liveCopy(post: BlogPost): BlogPost {
  const published = cms.publishedArticles.get(post.id);
  return published ? { ...post, ...structuredClone(published) } : post;
}

function markChanges(post: BlogPost): void {
  const published = cms.publishedArticles.get(post.id);
  post.hasUnpublishedChanges = published ? JSON.stringify(published) !== JSON.stringify(articleInput(post)) : false;
}

export function articleRevisionStore() {
  return cms.articleRevisions;
}

/** Copies a revision into the working copy (never to the public copy). */
export async function restoreArticleRevision(id: string, revisionId: string, ctx: MutationContext): Promise<{ id: string; version: number; updatedAt: string }> {
  const post = find(db.blogPosts, id);
  const revision = cms.articleRevisions.get(id)?.find((item) => item.id === revisionId) ?? notFound();
  if (post.status === "archived") throw new ApiError("conflict", "", 409, { status: "archived" });
  const restored = structuredClone(revision.snapshot);
  if (restored.slug !== post.slug && db.blogPosts.some((item) => item.id !== id && item.slug === restored.slug && item.locale === restored.locale)) conflict("slug", "Another article in this language already uses this URL.");
  Object.assign(post, restored, { locale: post.locale, translationKey: post.translationKey, updatedAt: now(), updatedBy: ctx.actor, version: post.version + 1 });
  markChanges(post);
  addRevision(cms.articleRevisions, "article", id, "restored", articleInput(post), ctx.actor, { locale: post.locale, note: `#${revision.number}` });
  record(ctx, "post.revision_restored", { type: "post", id, label: post.title }, { changes: [{ field: "revision", from: "", to: `#${revision.number}` }] });
  return { id, version: post.version, updatedAt: post.updatedAt };
}

function toPublic(source: BlogPost): PublicBlogPost {
  const post = liveCopy(source);
  const translations: PublicBlogPost["translations"] = {};
  for (const other of db.blogPosts) {
    const live = liveCopy(other);
    if (other.translationKey === post.translationKey && isDue(other) && live.seo.robotsIndex) translations[other.locale] = live.slug;
  }
  return {
    ...structuredClone(post),
    category: db.blogCategories.find((category) => category.id === post.categoryId) ?? null,
    author: db.blogAuthors.find((author) => author.id === post.authorId) ?? null,
    translations,
  };
}

function flatten(tree: unknown, prefix = "", out = new Map<string, string>()): Map<string, string> {
  if (typeof tree === "object" && tree !== null) {
    for (const [key, value] of Object.entries(tree)) {
      if (typeof value === "string") out.set(`${prefix}${key}`, value);
      else flatten(value, `${prefix}${key}.`, out);
    }
  }
  return out;
}

function languageRows() {
  const english = flatten(en);
  const bangla = flatten(bn);
  return db.languages.map((language) => {
    const own = language.code === "en" ? english : language.code === "bn" ? bangla : new Map<string, string>();
    const overrides = translationOverrides.get(language.code) ?? new Map<string, string>();
    const translated = [...english.keys()].filter((key) => own.has(key) || overrides.has(key)).length;
    return {
      ...language,
      coverage: Math.round((translated / english.size) * 100),
      publicSeo: language.code === "en" || language.code === "bn",
    };
  });
}

function ownerOf(listing: AdminListing) {
  return { id: listing.hostId, name: listing.hostName };
}

function updateUser(id: string, ctx: MutationContext, action: string, change: Partial<AdminUser>, sensitive = false): AdminUser {
  const user = find(db.users, id);
  const before = { ...user };
  Object.assign(user, change);
  record(ctx, action, { type: "user", id, label: user.name }, { changes: diff(before, user), sensitive });
  return structuredClone(user);
}

function updateListing(id: string, ctx: MutationContext, action: string, change: Partial<AdminListing>): AdminListing {
  const listing = find(db.listings, id);
  const before = { ...listing, lastEditedBy: null };
  Object.assign(listing, change, { updatedAt: now(), lastEditedBy: ctx.actor });
  record(ctx, action, { type: "listing", id, label: listing.title }, { changes: diff(before, { ...listing, lastEditedBy: null, updatedAt: before.updatedAt }), onBehalfOf: ownerOf(listing) });
  return structuredClone(listing);
}

function twoFactorParties(user: SessionUser) {
  return {
    actor: { id: user.id, name: user.name, role: user.role === "super_admin" ? ("super_admin" as const) : ("admin" as const) },
    target: { type: "admin" as const, id: user.id, label: user.name },
  };
}

function assertNotLocked(entry: TwoFactorRecord): void {
  if (entry.lockedUntil && Date.parse(entry.lockedUntil) <= Date.now()) entry.lockedUntil = null;
  if (entry.lockedUntil && Date.parse(entry.lockedUntil) > Date.now()) throw new ApiError("validation", "Too many wrong codes. Try again later.", 429, { code: "locked" });
}

function failCode(entry: TwoFactorRecord, user: SessionUser): never {
  entry.failures += 1;
  if (entry.failures >= MAX_FAILURES) {
    entry.failures = 0;
    entry.lockedUntil = new Date(Date.now() + LOCK_MS).toISOString();
  }
  const { actor, target } = twoFactorParties(user);
  record({ actor, reason: entry.lockedUntil ? "Wrong two-step code; sign-in locked" : "Wrong two-step code" }, "admin.two_factor_failed", target, { sensitive: true, outcome: "failed" });
  conflict("code", "That code is not right.");
}

function twoFactorStatus(adminId: string, sessionKey: string): TwoFactorStatus {
  const entry = twoFactor.get(adminId);
  const enrolled = Boolean(entry?.enabledAt);
  return {
    platformRequires: settings.security.requireTwoFactor,
    recoveryCodesLeft: enrolled ? (entry?.recovery?.length ?? 0) : 0,
    required: settings.security.requireTwoFactor || enrolled,
    enrolled,
    verified: (verifiedSessions.get(`${adminId}:${sessionKey}`) ?? 0) > Date.now(),
    lockedUntil: entry?.lockedUntil && Date.parse(entry.lockedUntil) > Date.now() ? entry.lockedUntil : null,
  };
}


/** Price of one night: calendar override, else weekend price on Friday/Saturday, else the nightly price. */
export function nightPrice(listing: AdminListing, day: IsoDate): number {
  const override = priceOverrides.get(listing.id)?.get(day);
  if (override !== undefined) return override;
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return (weekday === 5 || weekday === 6) && listing.weekendPrice > 0 ? listing.weekendPrice : listing.nightlyPrice;
}

/** Nights in [from, to) that are blocked or taken by an active reservation. */
export function conflictingNights(listingId: string, from: IsoDate, to: IsoDate, ignoreReservation?: string): IsoDate[] {
  const nights = eachDate(from, addDays(to, -1));
  const blocked = db.blockedDates.get(listingId) ?? new Set<IsoDate>();
  const taken = new Set<IsoDate>();
  for (const reservation of db.reservations) {
    if (reservation.listingId !== listingId || reservation.id === ignoreReservation || !["confirmed", "pending", "completed"].includes(reservation.status)) continue;
    if (reservation.checkOut <= from || reservation.checkIn >= to) continue;
    for (const day of eachDate(reservation.checkIn, addDays(reservation.checkOut, -1))) taken.add(day);
  }
  return nights.filter((day) => blocked.has(day) || taken.has(day));
}

/** The given nights that an active reservation holds. */
function conflictingNightsByReservation(listingId: string, dates: IsoDate[]): IsoDate[] {
  const taken = new Set<IsoDate>();
  for (const reservation of db.reservations) {
    if (reservation.listingId !== listingId || !["confirmed", "pending", "completed"].includes(reservation.status)) continue;
    for (const day of eachDate(reservation.checkIn, addDays(reservation.checkOut, -1))) taken.add(day);
  }
  return dates.filter((day) => taken.has(day));
}

function calendarRow(listing: AdminListing, days: IsoDate[], today: IsoDate): CalendarRow {
  const from = days[0]!;
  const end = addDays(days[days.length - 1]!, 1);
  const blocked = db.blockedDates.get(listing.id) ?? new Set<IsoDate>();
  const overrides = priceOverrides.get(listing.id);
  const night = new Map<IsoDate, "booked" | "pending">();
  const stays: CalendarStay[] = [];
  for (const reservation of db.reservations) {
    if (reservation.listingId !== listing.id || !["confirmed", "pending", "completed"].includes(reservation.status)) continue;
    if (reservation.checkOut <= from || reservation.checkIn >= end) continue;
    stays.push({ reservationId: reservation.id, code: reservation.code, guestName: reservation.guestName, status: reservation.status, checkIn: reservation.checkIn, checkOut: reservation.checkOut });
    for (const day of eachDate(reservation.checkIn, addDays(reservation.checkOut, -1))) night.set(day, reservation.status === "pending" ? "pending" : "booked");
  }
  const open = listing.status === "approved" && listing.visibility === "listed";
  return {
    listingId: listing.id,
    title: listing.title,
    cover: listing.photos[0]?.url ?? null,
    hostId: listing.hostId,
    hostName: listing.hostName,
    hostPhone: db.users.find((user) => user.id === listing.hostId)?.phone ?? null,
    location: `${listing.area}, ${listing.city}`,
    address: [listing.area, listing.city].filter(Boolean).join(", "),
    nightlyPrice: listing.nightlyPrice,
    status: listing.status,
    visibility: listing.visibility,
    stays: stays.sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    days: days.map((date) => ({
      date,
      state: night.get(date) ?? (blocked.has(date) ? "blocked" : date < today || !open ? "unavailable" : "available"),
      price: nightPrice(listing, date),
      customPrice: overrides?.has(date) ?? false,
    })),
  };
}

function quoteBooking(request: GuestBookingRequest): BookingQuote {
  const problems: BookingProblem[] = [];
  const listing = db.listings.find((item) => item.id === request.listingId);
  const guest = db.users.find((item) => item.id === request.guestId);
  if (!listing || listing.status !== "approved" || listing.visibility !== "listed") problems.push("not_bookable");
  if (!guest || guest.role !== "guest") problems.push("not_guest");
  else if (guest.status !== "active") problems.push("guest_inactive");
  const validDates = request.checkIn < request.checkOut && request.checkIn >= db.isoToday();
  if (!validDates) problems.push("dates");
  const nights = validDates ? eachDate(request.checkIn, addDays(request.checkOut, -1)) : [];
  if (listing && validDates && nights.length < listing.minNights) problems.push("min_nights");
  if (nights.length > settings.booking.maxNights) problems.push("too_long");
  if (listing && request.adults + request.children > listing.guests) problems.push("too_many_guests");
  const conflicts = listing && validDates && nights.length <= 366 ? conflictingNights(listing.id, request.checkIn, request.checkOut) : [];
  if (conflicts.length > 0) problems.push("unavailable");
  const nightly = listing ? nights.slice(0, 366).map((date) => ({ date, price: nightPrice(listing, date) })) : [];
  const nightsTotal = nightly.reduce((sum, night) => sum + night.price, 0);
  const cleaningFee = listing?.cleaningFee ?? 0;
  const rate = settings.commission.guestServiceFeeRate;
  const serviceFee = Math.round((nightsTotal + cleaningFee) * rate);
  const commission = Math.round((nightsTotal + cleaningFee) * settings.commission.hostCommissionRate);
  return {
    nights: nightly.length,
    nightly,
    nightsTotal,
    cleaningFee,
    extraGuestFee: 0,
    discount: 0,
    serviceFee,
    serviceFeeRate: rate,
    total: nightsTotal + cleaningFee + serviceFee,
    commission,
    hostPayout: nightsTotal + cleaningFee - commission,
    conflicts,
    problems,
  };
}

function paymentTransaction(reservation: AdminReservation, status: Transaction["status"]): Transaction {
  return {
    id: nextId("txn"),
    reference: `PAY-${reservation.code}`,
    type: "booking_payment",
    status,
    method: reservation.paymentMethod ?? "cash",
    amount: reservation.total,
    commission: status === "succeeded" ? reservation.commission + reservation.serviceFee : 0,
    net: status === "succeeded" ? reservation.hostPayout : 0,
    reservationId: reservation.id,
    reservationCode: reservation.code,
    hostId: reservation.hostId,
    hostName: reservation.hostName,
    guestId: reservation.guestId,
    guestName: reservation.guestName,
    createdAt: now(),
  };
}

/** Hooks that run when a booking's payment succeeds (referral reward). Registered by the operations mock. */
/** A paid booking may complete a referral (reward credited exactly once). Loaded lazily: admin-ops imports this module. */
async function notifyBookingPaid(reservation: AdminReservation, ctx: MutationContext): Promise<void> {
  const { rewardReferralForBooking } = await import("./admin-ops");
  await rewardReferralForBooking(structuredClone(reservation), ctx);
}

/** Booking count always from the shared reservations. */
function withUserCounts<T extends AdminUser>(user: T): T {
  const mine = db.reservations.filter((reservation) => reservation.guestId === user.id || reservation.hostId === user.id);
  const spent = user.role === "guest" ? mine.filter((reservation) => reservation.guestId === user.id && (reservation.status === "confirmed" || reservation.status === "completed")).reduce((sum, reservation) => sum + reservation.total, 0) : 0;
  return { ...user, bookingsCount: mine.length, spent, listingsCount: user.role === "host" ? db.listings.filter((listing) => listing.hostId === user.id).length : user.listingsCount };
}

const digitsOf = (phone: string | null | undefined) => (phone ?? "").replace(/\D/g, "").replace(/^880/, "0");

/** Booked count and total reservations, always from the shared reservation records. */
function withBookingStats(listing: AdminListing): AdminListing {
  const mine = db.reservations.filter((reservation) => reservation.listingId === listing.id);
  return { ...listing, reservationCount: mine.length, bookedCount: mine.filter((reservation) => reservation.status === "confirmed" || reservation.status === "completed").length };
}

export const mockAdminService: AdminService = {
  async me(user) {
    const account = db.adminAccounts.find((item) => item.id === user.id);
    const role = user.role === "super_admin" ? "super_admin" : "admin";
    const permissions = role === "super_admin" ? [...ADMIN_PERMISSIONS] : (account?.permissions ?? [...DEFAULT_ADMIN_PERMISSIONS]).filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
    return { id: user.id, name: user.name, email: user.email, role, permissions };
  },

  async overview() {
    const count = (role: AdminUser["role"]) => db.users.filter((user) => user.role === role).length;
    const byStatus = { pending: 0, confirmed: 0, completed: 0, cancelled: 0, declined: 0 };
    for (const reservation of db.reservations) byStatus[reservation.status] += 1;
    return structuredClone({
      users: { total: db.users.length, hosts: count("host"), coHosts: count("co_host"), guests: count("guest") },
      listings: {
        total: db.listings.length,
        active: db.listings.filter((listing) => listing.status === "approved" && listing.visibility === "listed").length,
        pending: db.listings.filter((listing) => listing.status === "pending").length,
      },
      reservations: { total: db.reservations.length, byStatus },
      finance: financeTotals(),
      recentTransactions: db.transactions.slice(0, 6),
      recentUsers: [...db.users].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)).slice(0, 6),
      pendingVerifications: db.users.filter((user) => user.verification === "pending").slice(0, 6),
      recentTickets: [...db.tickets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    });
  },

  users: {
    async list(query) {
      const items = db.users
        .filter(
          (user) =>
            matchesText(query, user.name, user.email, user.phone, user.city, user.address ?? "") &&
            (!query.role || oneIn(query.role, user.role)) &&
            (!query.status || oneIn(query.status, user.status) || oneIn(query.status, user.verification)),
        )
        .map(withUserCounts);
      return structuredClone(paginate(items, query, "joinedAt"));
    },
    async get(id) {
      const found = db.users.find((item) => item.id === id);
      const user = found ? withUserCounts(found) : undefined;
      if (!user) return null;
      return structuredClone({
        ...user,
        documents: db.documents.get(id) ?? [],
        coHosts: db.coHostLinks.filter((link) => link.hostId === id || link.coHostId === id),
      });
    },
    async create(input, ctx) {
      if (db.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) conflict("email", "An account with this email already exists.");
      if (input.phone && db.users.some((user) => user.phone && digitsOf(user.phone) === digitsOf(input.phone))) conflict("phone", "An account with this phone number already exists.");
      const status = input.status ?? "invited";
      const verification = input.role === "guest" ? "unverified" : (input.verification ?? "unverified");
      const user: AdminUser = {
        id: nextId(`usr_${input.role}`),
        name: input.name,
        email: input.email,
        phone: input.phone || null,
        role: input.role,
        status,
        verification,
        city: input.city,
        joinedAt: now(),
        lastActiveAt: null,
        listingsCount: 0,
        bookingsCount: 0,
        earnings: 0,
        avatarUrl: input.avatarUrl || null,
        address: input.address || null,
        adminNotes: input.adminNotes || null,
      };
      db.users.unshift(user);
      db.documents.set(user.id, []);
      record(ctx, `user.created_${input.role}`, { type: "user", id: user.id, label: user.name }, {
        changes: [
          { field: "email", from: "—", to: user.email },
          { field: "status", from: "—", to: status },
          ...(input.role === "guest" ? [] : [{ field: "verification", from: "—", to: verification }]),
          ...(user.avatarUrl ? [{ field: "photo", from: "—", to: "uploaded" }] : []),
          ...(user.adminNotes ? [{ field: "adminNotes", from: "—", to: user.adminNotes }] : []),
        ],
      });
      return structuredClone(user);
    },
    async update(id, patch, ctx) {
      if (patch.phone && db.users.some((user) => user.id !== id && user.phone && digitsOf(user.phone) === digitsOf(patch.phone))) conflict("phone", "An account with this phone number already exists.");
      return updateUser(id, ctx, "user.updated", { name: patch.name, phone: patch.phone || null, city: patch.city, address: patch.address || null });
    },
    async setStatus(id, status, ctx) {
      return updateUser(id, ctx, `user.${status}`, { status });
    },
    async setVerification(id, status, ctx) {
      const user = updateUser(id, ctx, `user.verification_${status}`, { verification: status });
      for (const document of db.documents.get(id) ?? []) document.status = status;
      return user;
    },
    async accessDocuments(id, ctx) {
      const user = find(db.users, id);
      const documents = db.documents.get(id) ?? [];
      record(ctx, "user.documents_viewed", { type: "user", id, label: user.name }, { sensitive: true });
      const label = (kind: string) =>
        `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="100%" height="100%" rx="16" fill="#f6f7f8"/><text x="50%" y="46%" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#33383b">SAMPLE ${kind.toUpperCase()}</text><text x="50%" y="58%" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#6b7177">${user.name} · mock data</text></svg>`)}`;
      return {
        documents: documents.map((document) => ({ ...document, url: label(document.kind.replace("_", " ")) })),
        nidNumber: documents.length ? `19${id.length}${String(id.charCodeAt(4)).padStart(3, "0")}4821` : null,
        expiresAt: new Date(Date.now() + settings.security.documentLinkMinutes * 60_000).toISOString(),
      };
    },
    async sendPasswordReset(id, ctx) {
      const user = find(db.users, id);
      record(ctx, "user.password_reset_sent", { type: "user", id, label: user.name }, { sensitive: true });
      return { sentTo: user.email };
    },
    async setCoHost(hostId, coHostId, scope, ctx, listingIds) {
      const host = find(db.users, hostId);
      const coHost = find(db.users, coHostId);
      if (host.role !== "host" || coHost.role !== "co_host") conflict("coHostId", "Choose a host and a co-host.");
      const index = db.coHostLinks.findIndex((link) => link.hostId === hostId && link.coHostId === coHostId);
      const before = index >= 0 ? db.coHostLinks[index]!.scope : "—";
      const beforeListings = index >= 0 ? (db.coHostLinks[index]!.listingIds ?? []) : [];
      const since = index >= 0 ? db.coHostLinks[index]!.since : now();
      if (index >= 0) db.coHostLinks.splice(index, 1);
      const owned = new Set(db.listings.filter((listing) => listing.hostId === hostId).map((listing) => listing.id));
      const allowed = (listingIds ?? beforeListings).filter((id) => owned.has(id));
      if (scope) db.coHostLinks.push({ hostId, hostName: host.name, coHostId, coHostName: coHost.name, scope, since, listingIds: allowed });
      record(ctx, scope ? (index >= 0 ? "cohost.access_updated" : "cohost.access_granted") : "cohost.access_removed", { type: "user", id: coHostId, label: coHost.name }, {
        onBehalfOf: { id: hostId, name: host.name },
        changes: [
          { field: "scope", from: before, to: scope ?? "—" },
          ...(scope && beforeListings.join(",") !== allowed.join(",") ? [{ field: "listings", from: beforeListings.length ? beforeListings.join(", ") : "all", to: allowed.length ? allowed.join(", ") : "all" }] : []),
        ],
      });
      return structuredClone(db.coHostLinks.filter((link) => link.hostId === hostId || link.coHostId === hostId));
    },
    async createCoHost(hostId, input, scope, ctx, listingIds) {
      const host = find(db.users, hostId);
      if (host.role !== "host") conflict("hostId", "Co-hosts can only be added to a host.");
      const coHost = await mockAdminService.users.create({ ...input, role: "co_host" }, ctx);
      await mockAdminService.users.setCoHost(hostId, coHost.id, scope, ctx, listingIds);
      return coHost;
    },
    async bulkVerification(ids, status, ctx) {
      return ids.map((id) => {
        const user = db.users.find((item) => item.id === id);
        if (!user) return SKIPPED(id, id, "not_found");
        if (user.role === "guest") return SKIPPED(id, user.name, "not_host");
        if (user.verification === status) return SKIPPED(id, user.name, "already");
        if (status === "verified" && !(db.documents.get(id) ?? []).length) return SKIPPED(id, user.name, "no_documents");
        updateUser(id, ctx, `user.verification_${status}`, { verification: status });
        for (const document of db.documents.get(id) ?? []) document.status = status;
        return { id, label: user.name, ok: true, error: null };
      });
    },
  },

  listings: {
    async bulkStatus(ids, status, ctx) {
      return ids.map((id) => {
        const listing = db.listings.find((item) => item.id === id);
        if (!listing) return SKIPPED(id, id, "not_found");
        const problem = listingProblem(listing, status);
        if (problem) return SKIPPED(id, listing.title, problem);
        updateListing(id, ctx, `listing.${status}`, { status, ...(status === "approved" ? {} : { visibility: "unlisted" as const }) });
        return { id, label: listing.title, ok: true, error: null };
      });
    },
    async list(query) {
      const items = db.listings.filter(
        (listing) =>
          matchesText(query, listing.title, listing.hostName, listing.city, listing.area, listing.id) &&
          (!query.status || oneIn(query.status, listing.status)) &&
          (!query.hostId || listing.hostId === query.hostId),
      );
      const result = structuredClone(paginate(items, query, "updatedAt"));
      return { ...result, items: result.items.map(withBookingStats) };
    },
    async get(id) {
      const listing = db.listings.find((item) => item.id === id);
      return listing ? withBookingStats(structuredClone(listing)) : null;
    },
    async requestChanges(id, ctx) {
      const listing = find(db.listings, id);
      if (listing.status !== "pending") conflict("status", "Only listings waiting for review can be sent back.");
      return updateListing(id, ctx, "listing.changes_requested", { status: "draft", visibility: "unlisted" });
    },
    async create(hostId, input, ctx) {
      const host = find(db.users, hostId);
      if (host.role !== "host") conflict("hostId", "Choose a host account.");
      const listing: AdminListing = {
        ...structuredClone(input),
        id: nextId("lst"),
        hostId,
        hostName: host.name,
        status: "pending",
        visibility: "unlisted",
        rating: null,
        reviewsCount: 0,
        createdAt: now(),
        updatedAt: now(),
        lastEditedBy: ctx.actor,
      };
      db.listings.unshift(listing);
      db.blockedDates.set(listing.id, new Set());
      host.listingsCount += 1;
      record(ctx, "listing.created", { type: "listing", id: listing.id, label: listing.title }, { onBehalfOf: { id: host.id, name: host.name } });
      return structuredClone(listing);
    },
    async update(id, input, ctx) {
      return updateListing(id, ctx, "listing.updated", structuredClone(input));
    },
    async setStatus(id, status, ctx) {
      return updateListing(id, ctx, `listing.${status}`, { status, ...(status === "approved" ? {} : { visibility: "unlisted" as const }) });
    },
    async setVisibility(id, visibility, ctx) {
      const listing = find(db.listings, id);
      if (visibility === "listed" && listing.status !== "approved") conflict("visibility", "Only approved listings can be listed.");
      return updateListing(id, ctx, `listing.${visibility}`, { visibility });
    },
    async availability(id, from, to) {
      find(db.listings, id);
      const blocked = [...(db.blockedDates.get(id) ?? [])].filter((day) => day >= from && day <= to).sort();
      const booked = new Set<IsoDate>();
      for (const reservation of db.reservations) {
        if (reservation.listingId !== id || !["confirmed", "pending", "completed"].includes(reservation.status)) continue;
        for (const day of eachDate(reservation.checkIn, addDays(reservation.checkOut, -1))) if (day >= from && day <= to) booked.add(day);
      }
      return { listingId: id, blocked, booked: [...booked].sort() };
    },
    async setAvailability(id, dates, blocked, ctx) {
      const listing = find(db.listings, id);
      // Nights held by a reservation are never blocked or opened from the calendar.
      const held = new Set(conflictingNightsByReservation(id, dates));
      if (held.size === dates.length) conflict("dates", "Those nights are booked.");
      dates = dates.filter((day) => !held.has(day));
      const set = db.blockedDates.get(id) ?? new Set<IsoDate>();
      db.blockedDates.set(id, set);
      for (const day of dates) {
        if (blocked) set.add(day);
        else set.delete(day);
      }
      const sorted = [...dates].sort();
      record(ctx, blocked ? "calendar.blocked" : "calendar.opened", { type: "listing", id, label: listing.title }, {
        onBehalfOf: ownerOf(listing),
        changes: [{ field: "dates", from: blocked ? "open" : "blocked", to: `${sorted[0]} → ${sorted[sorted.length - 1]} (${sorted.length})` }],
      });
      return this.availability(id, sorted[0]!, sorted[sorted.length - 1]!);
    },
  },

  calendar: {
    async month(query) {
      const today = db.isoToday();
      const { from, to } = query;
      const days = from && to && from <= to && differenceInDays(to, from) < 62 ? eachDate(from, to) : eachDate(firstDayOfMonth(query.month), lastDayOfMonth(query.month));
      const text = query.q?.trim().toLowerCase() ?? "";
      const address = query.address?.trim().toLowerCase() ?? "";
      const phone = query.phone?.replace(/\D/g, "") ?? "";
      const listings = db.listings
        .filter((listing) => listing.status !== "draft")
        .filter((listing) => !text || [listing.title, listing.hostName, listing.city, listing.area, listing.id].some((value) => value.toLowerCase().includes(text)))
        .filter((listing) => !query.city || listing.city === query.city)
        .filter((listing) => !query.hostId || listing.hostId === query.hostId)
        .filter((listing) => !address || `${listing.area} ${listing.city}`.toLowerCase().includes(address))
        .filter((listing) => !phone || (db.users.find((user) => user.id === listing.hostId)?.phone ?? "").replace(/\D/g, "").includes(phone))
        .sort((a, b) => a.title.localeCompare(b.title));
      let rows = listings.map((listing) => calendarRow(listing, days, today));
      if (query.filter === "booked") rows = rows.filter((row) => row.days.some((day) => day.state === "booked"));
      if (query.filter === "pending") rows = rows.filter((row) => row.days.some((day) => day.state === "pending"));
      if (query.filter === "blocked") rows = rows.filter((row) => row.days.some((day) => day.state === "blocked"));
      if (query.filter === "free") rows = rows.filter((row) => row.days.some((day) => day.state === "available"));
      const start = (query.page - 1) * query.pageSize;
      return structuredClone({
        month: query.month,
        days,
        today,
        rows: rows.slice(start, start + query.pageSize),
        total: rows.length,
        page: query.page,
        pageSize: query.pageSize,
        cities: [...new Set(db.listings.map((listing) => listing.city))].sort(),
      });
    },
    async setPrices(listingId, dates, price, ctx) {
      const listing = find(db.listings, listingId);
      if (price !== null && (!Number.isInteger(price) || price < 1 || price > 1_000_000)) conflict("price", "Enter a nightly price between 1 and 1,000,000.");
      const skipped = conflictingNightsByReservation(listingId, dates);
      const changeable = dates.filter((day) => !skipped.includes(day)).sort();
      if (changeable.length === 0) conflict("dates", "Those nights are booked.");
      const map = priceOverrides.get(listingId) ?? new Map<IsoDate, number>();
      priceOverrides.set(listingId, map);
      for (const day of changeable) {
        if (price === null) map.delete(day);
        else map.set(day, price);
      }
      record(ctx, price === null ? "calendar.price_reset" : "calendar.price_set", { type: "listing", id: listingId, label: listing.title }, {
        onBehalfOf: ownerOf(listing),
        changes: [{ field: "price", from: "", to: `${price ?? "default"} · ${changeable[0]} → ${changeable[changeable.length - 1]} (${changeable.length})` }],
      });
      return { changed: changeable.length, skipped };
    },
  },

  reservations: {
    async list(query) {
      const today = db.isoToday();
      const items = db.reservations.filter((reservation) => {
        if (!matchesText(query, reservation.code, reservation.guestName, reservation.hostName, reservation.listingTitle)) return false;
        if (query.hostId && reservation.hostId !== query.hostId && reservation.guestId !== query.hostId) return false;
        if (query.listingId && reservation.listingId !== query.listingId) return false;
        if (query.from && reservation.checkIn < query.from) return false;
        if (query.to && reservation.checkIn > query.to) return false;
        switch (query.status) {
          case "upcoming":
            return (reservation.status === "confirmed" || reservation.status === "pending") && reservation.checkIn >= today;
          case "cancelled":
            return reservation.status === "cancelled" || reservation.status === "declined";
          case undefined:
          case "":
            return true;
          default:
            return reservation.status === query.status;
        }
      });
      return structuredClone(paginate(items, query, "checkIn"));
    },
    async get(id) {
      const reservation = db.reservations.find((item) => item.id === id || item.code === id);
      return reservation ? structuredClone(reservation) : null;
    },
    async setStatus(id, status, ctx) {
      const reservation = find(db.reservations, id);
      const before = { ...reservation };
      reservation.status = status;
      if (status === "cancelled" && reservation.paymentStatus === "paid") {
        reservation.paymentStatus = "refunded";
        db.refunds.unshift({ id: nextId("ref"), reservationId: id, reservationCode: reservation.code, guestName: reservation.guestName, hostName: reservation.hostName, amount: reservation.total, cancellationCharge: 0, reason: ctx.reason, status: "requested", requestedAt: now() });
      }
      record(ctx, `reservation.${status}`, { type: "reservation", id, label: reservation.code }, { changes: diff(before, reservation), onBehalfOf: { id: reservation.hostId, name: reservation.hostName } });
      return structuredClone(reservation);
    },
    async quote(request) {
      return quoteBooking(request);
    },
    async createForGuest(input, ctx) {
      const quote = quoteBooking(input);
      if (quote.problems.length > 0) conflict(quote.problems[0] === "unavailable" ? "checkIn" : quote.problems[0] === "not_guest" || quote.problems[0] === "guest_inactive" ? "guestId" : "listingId", `booking:${quote.problems[0]}`);
      const listing = find(db.listings, input.listingId);
      const guest = find(db.users, input.guestId);
      const id = nextId("res");
      const code = `HM${String(60000 + sequence)}`;
      const at = now();
      const paymentStatus = input.paymentStatus;
      const reservation: AdminReservation = {
        id,
        code,
        listingId: listing.id,
        listingTitle: listing.title,
        hostId: listing.hostId,
        hostName: listing.hostName,
        guestId: guest.id,
        guestName: guest.name,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        nights: quote.nights,
        guests: input.adults + input.children,
        status: paymentStatus === "failed" ? "pending" : "confirmed",
        paymentStatus,
        subtotal: quote.nightsTotal + quote.cleaningFee,
        discount: quote.discount,
        serviceFee: quote.serviceFee,
        total: quote.total,
        commission: quote.commission,
        hostPayout: quote.hostPayout,
        couponCode: null,
        createdAt: at,
        createdBy: ctx.actor,
        createdReason: ctx.reason,
        adults: input.adults,
        children: input.children,
        specialRequests: input.specialRequests,
        paymentMethod: input.paymentMethod,
        paymentHistory: [{ at, status: paymentStatus, by: ctx.actor, note: ctx.reason }],
      };
      db.reservations.unshift(reservation);
      if (paymentStatus !== "pending") db.transactions.unshift(paymentTransaction(reservation, paymentStatus === "paid" ? "succeeded" : "failed"));
      record(ctx, "reservation.created_for_guest", { type: "reservation", id, label: code }, {
        sensitive: true,
        onBehalfOf: { id: guest.id, name: guest.name },
        changes: [
          { field: "listing", from: "—", to: listing.title },
          { field: "dates", from: "—", to: `${input.checkIn} → ${input.checkOut}` },
          { field: "total", from: "—", to: String(quote.total) },
          { field: "payment", from: "—", to: `${input.paymentMethod} · ${paymentStatus}` },
        ],
      });
      if (paymentStatus === "paid") await notifyBookingPaid(reservation, ctx);
      return structuredClone(reservation);
    },
    async setPayment(id, status, ctx) {
      const reservation = find(db.reservations, id);
      const before = reservation.paymentStatus;
      const allowed: Record<string, readonly string[]> = { pending: ["paid", "failed"], failed: ["paid"], paid: ["refunded"] };
      if (!allowed[before]?.includes(status)) conflict("status", `booking:payment_${before}_${status}`);
      reservation.paymentStatus = status;
      if (status === "paid" && reservation.status === "pending") reservation.status = "confirmed";
      if (status === "refunded") reservation.status = "cancelled";
      reservation.paymentHistory = [...(reservation.paymentHistory ?? []), { at: now(), status, by: ctx.actor, note: ctx.reason }];
      if (status === "paid") db.transactions.unshift(paymentTransaction(reservation, "succeeded"));
      if (status === "failed") db.transactions.unshift(paymentTransaction(reservation, "failed"));
      if (status === "refunded") db.transactions.unshift({ ...paymentTransaction(reservation, "succeeded"), id: nextId("txn"), reference: `REF-${reservation.code}`, type: "refund", amount: -reservation.total, commission: 0, net: -reservation.total });
      record(ctx, `reservation.payment_${status}`, { type: "reservation", id, label: reservation.code }, { sensitive: true, onBehalfOf: { id: reservation.guestId, name: reservation.guestName }, changes: [{ field: "paymentStatus", from: before, to: status }] });
      if (status === "paid") await notifyBookingPaid(reservation, ctx);
      return structuredClone(reservation);
    },
  },

  finance: {
    async overview() {
      return structuredClone({ ...financeTotals(), commissionSettings: settings.commission });
    },
    async transactions(query) {
      return structuredClone(paginate(filterTransactions(query), query, "createdAt"));
    },
    async transaction(id) {
      const item = db.transactions.find((transaction) => transaction.id === id);
      return item ? structuredClone(item) : null;
    },
    async payouts(query) {
      const items = db.payouts.filter((payout) => matchesText(query, payout.hostName, payout.id, ...payout.reservationCodes) && (!query.status || oneIn(query.status, payout.status)) && (!query.hostId || payout.hostId === query.hostId) && inRange(query, payout.scheduledFor));
      return structuredClone(paginate(items, query, "scheduledFor"));
    },
    async setPayoutStatus(id, status, ctx) {
      const payout = find(db.payouts, id);
      if ((status === "processing" || status === "completed") && isPayoutHeld(payout.hostId)) conflict("status", "Payouts to this host are on hold. Release the hold first.");
      const before = { ...payout };
      payout.status = status;
      payout.paidAt = status === "completed" ? now() : null;
      payout.failureReason = status === "failed" ? ctx.reason : null;
      record(ctx, `payout.${status}`, { type: "payout", id, label: `${payout.hostName} · ${payout.amount}` }, { changes: diff(before, payout), sensitive: true, onBehalfOf: { id: payout.hostId, name: payout.hostName } });
      return structuredClone(payout);
    },
    async refunds(query) {
      const items = db.refunds.filter((refund) => matchesText(query, refund.reservationCode, refund.guestName, refund.hostName) && (!query.status || oneIn(query.status, refund.status)) && inRange(query, refund.requestedAt));
      return structuredClone(paginate(items, query, "requestedAt"));
    },
    async decideRefund(id, decision, ctx) {
      const refund = find(db.refunds, id);
      if (refund.status !== "requested") conflict("status", "This refund was already decided.");
      const before = { ...refund };
      refund.status = decision === "approved" ? "processed" : "rejected";
      record(ctx, `refund.${decision}`, { type: "refund", id, label: refund.reservationCode }, { changes: diff(before, refund), sensitive: true });
      return structuredClone(refund);
    },
    async setCommission(next, ctx) {
      const before = settings.commission;
      settings = { ...settings, commission: { ...next } };
      record(ctx, "settings.commission_updated", { type: "settings", id: "commission", label: "Commission" }, { changes: diff(before, next), sensitive: true });
      return structuredClone(settings.commission);
    },
    async exportCsv(report, query) {
      const all = { ...query, page: 1, pageSize: 100_000 };
      if (report === "transactions") {
        const rows = filterTransactions(all);
        return toCsv(["Reference", "Date", "Type", "Status", "Method", "Host", "Guest", "Reservation", "Amount (BDT)", "Platform (BDT)"], rows.map((row) => [row.reference, row.createdAt, row.type, row.status, row.method, row.hostName, row.guestName ?? "", row.reservationCode ?? "", row.amount, row.net]));
      }
      if (report === "payouts") {
        const { items } = await this.payouts(all);
        return toCsv(["Payout", "Host", "Scheduled", "Status", "Method", "Account", "Amount (BDT)", "Reservations"], items.map((row) => [row.id, row.hostName, row.scheduledFor, row.status, row.method, row.account, row.amount, row.reservationCodes.join(" ")]));
      }
      const { items } = await this.refunds(all);
      return toCsv(["Refund", "Reservation", "Requested", "Status", "Guest", "Host", "Amount (BDT)", "Cancellation charge (BDT)", "Reason"], items.map((row) => [row.id, row.reservationCode, row.requestedAt, row.status, row.guestName, row.hostName, row.amount, row.cancellationCharge, row.reason]));
    },
  },

  coupons: {
    async list(query) {
      const items = db.coupons.filter((coupon) => matchesText(query, coupon.code, coupon.description) && (!query.status || couponState(coupon, db.isoToday()) === query.status));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async get(id) {
      const coupon = db.coupons.find((item) => item.id === id);
      return coupon ? structuredClone(coupon) : null;
    },
    async usage(id) {
      return structuredClone(db.couponUsage.get(id) ?? []);
    },
    async save(id, input, ctx) {
      if (!(await this.codeAvailable(input.code, id))) conflict("code", "This code is already used by another coupon.");
      if (id) {
        const coupon = find(db.coupons, id);
        const before = { ...coupon };
        Object.assign(coupon, structuredClone(input));
        record(ctx, "coupon.updated", { type: "coupon", id, label: coupon.code }, { changes: diff(before, coupon) });
        return structuredClone(coupon);
      }
      const coupon = { ...structuredClone(input), id: nextId("cpn"), usedCount: 0, totalDiscount: 0, bookingRevenue: 0, createdAt: now() };
      db.coupons.unshift(coupon);
      record(ctx, "coupon.created", { type: "coupon", id: coupon.id, label: coupon.code });
      return structuredClone(coupon);
    },
    async setActive(id, active, ctx) {
      const coupon = find(db.coupons, id);
      coupon.active = active;
      record(ctx, active ? "coupon.activated" : "coupon.deactivated", { type: "coupon", id, label: coupon.code }, { changes: [{ field: "active", from: String(!active), to: String(active) }] });
      return structuredClone(coupon);
    },
    async remove(id, ctx) {
      const coupon = find(db.coupons, id);
      db.coupons.splice(db.coupons.indexOf(coupon), 1);
      record(ctx, "coupon.deleted", { type: "coupon", id, label: coupon.code });
    },
    async codeAvailable(code, excludeId) {
      return !db.coupons.some((coupon) => coupon.code.toUpperCase() === code.toUpperCase() && coupon.id !== excludeId);
    },
  },

  offers: {
    async list(query) {
      const items = db.offers.filter((offer) => matchesText(query, offer.title, offer.description) && (!query.status || (query.status === "enabled") === offer.enabled));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async get(id) {
      const offer = db.offers.find((item) => item.id === id);
      return offer ? structuredClone(offer) : null;
    },
    async save(id, input, ctx) {
      if (id) {
        const offer = find(db.offers, id);
        const before = { ...offer };
        Object.assign(offer, structuredClone(input));
        record(ctx, "offer.updated", { type: "offer", id, label: offer.title }, { changes: diff(before, offer) });
        return structuredClone(offer);
      }
      const offer = { ...structuredClone(input), id: nextId("off"), views: 0, clicks: 0, bookings: 0, revenue: 0, createdAt: now() };
      db.offers.unshift(offer);
      record(ctx, "offer.created", { type: "offer", id: offer.id, label: offer.title });
      return structuredClone(offer);
    },
    async setEnabled(id, enabled, ctx) {
      const offer = find(db.offers, id);
      offer.enabled = enabled;
      record(ctx, enabled ? "offer.enabled" : "offer.disabled", { type: "offer", id, label: offer.title });
      return structuredClone(offer);
    },
    async remove(id, ctx) {
      const offer = find(db.offers, id);
      db.offers.splice(db.offers.indexOf(offer), 1);
      record(ctx, "offer.deleted", { type: "offer", id, label: offer.title });
    },
  },

  blog: {
    async list(query) {
      const items = db.blogPosts.filter(
        (post) =>
          matchesText(query, post.title, post.slug, post.seo.focusKeyword, ...post.tags) &&
          (query.status ? oneIn(query.status, post.status) : post.status !== "archived") &&
          (!query.type || oneIn(query.type, post.locale)) &&
          (!query.role || oneIn(query.role, post.categoryId)),
      );
      return structuredClone(paginate(items, query, "updatedAt"));
    },
    async get(id) {
      const post = db.blogPosts.find((item) => item.id === id);
      return post ? structuredClone(post) : null;
    },
    async save(id, input, ctx, options = {}) {
      if (!(await this.slugAvailable(input.slug, input.locale, id))) conflict("slug", "Another article in this language already uses this URL.");
      if (id) {
        const post = find(db.blogPosts, id);
        if (post.status === "archived") throw new ApiError("conflict", "", 409, { status: "archived" });
        if (options.baseVersion !== undefined && options.baseVersion !== post.version) throw new ApiError("conflict", "", 409, { version: "stale_version" });
        const before = articleInput(post);
        const changes = diff(before, structuredClone(input));
        if (changes.length === 0) return structuredClone(post);
        Object.assign(post, structuredClone(input), { updatedAt: now(), updatedBy: ctx.actor, version: post.version + 1 });
        markChanges(post);
        const fields = changes.map((change) => change.field);
        addRevision(cms.articleRevisions, "article", id, options.autosave ? "autosaved" : "draft_saved", articleInput(post), ctx.actor, { locale: post.locale, changes: fields });
        if (!options.autosave) {
          record(ctx, "post.updated", { type: "post", id, label: post.title }, { changes: changes.filter((change) => change.field !== "content" && change.field !== "document").concat(fields.some((field) => field === "content" || field === "document") ? [{ field: "body", from: "", to: "changed" }] : []) });
        }
        return structuredClone(post);
      }
      const post: BlogPost = { ...structuredClone(input), id: nextId("post"), status: "draft", publishAt: null, publishedAt: null, createdAt: now(), updatedAt: now(), version: 1, hasUnpublishedChanges: false, updatedBy: ctx.actor, publishedBy: null };
      db.blogPosts.unshift(post);
      addRevision(cms.articleRevisions, "article", post.id, "created", articleInput(post), ctx.actor, { locale: post.locale });
      record(ctx, "post.created", { type: "post", id: post.id, label: post.title });
      return structuredClone(post);
    },
    async setStatus(id, status, publishAt, ctx) {
      const post = find(db.blogPosts, id);
      const before = post.status;
      if (before === "archived" && status !== "draft") throw new ApiError("conflict", "", 409, { status: "archived" });
      // "draft" from older clients means "take it offline" for an article that was live.
      const next: BlogStatus = status === "draft" && cms.publishedArticles.has(id) ? "unpublished" : status;
      post.status = next;
      post.publishAt = next === "scheduled" ? publishAt : null;
      if (next === "published" || next === "scheduled") {
        // Publishing copies the working copy to the public copy; later saves stay private until the next publish.
        cms.publishedArticles.set(id, articleInput(post));
        post.publishedBy = ctx.actor;
        if (next === "published") post.publishedAt = now();
      }
      if (next === "unpublished" || next === "archived" || next === "draft") post.publishedAt = next === "draft" ? null : post.publishedAt;
      post.updatedAt = now();
      post.version += 1;
      markChanges(post);
      const kind = next === "published" || next === "scheduled" ? "published" : next === "archived" ? "archived" : "unpublished";
      addRevision(cms.articleRevisions, "article", id, kind, articleInput(post), ctx.actor, { locale: post.locale, note: ctx.reason });
      record(ctx, `post.${next}`, { type: "post", id, label: post.title }, { changes: [{ field: "status", from: before, to: next }] });
      return structuredClone(post);
    },
    async remove(id, ctx) {
      const post = find(db.blogPosts, id);
      db.blogPosts.splice(db.blogPosts.indexOf(post), 1);
      cms.publishedArticles.delete(id);
      record(ctx, "post.deleted", { type: "post", id, label: post.title });
    },
    async taxonomy() {
      const tags = [...new Set(db.blogPosts.flatMap((post) => post.tags))].sort();
      return structuredClone({ categories: db.blogCategories, authors: db.blogAuthors, tags });
    },
    async saveCategory(category, ctx) {
      if (db.blogCategories.some((item) => item.slug === category.slug && item.id !== category.id)) conflict("slug", "This category URL is taken.");
      const existing = db.blogCategories.find((item) => item.id === category.id);
      const saved = existing ? Object.assign(existing, category) : { ...category, id: nextId("cat") };
      if (!existing) db.blogCategories.push(saved);
      record(ctx, existing ? "blog.category_updated" : "blog.category_created", { type: "post", id: saved.id, label: saved.name.en });
      return structuredClone(saved);
    },
    async saveAuthor(author, ctx) {
      const existing = db.blogAuthors.find((item) => item.id === author.id);
      const saved = existing ? Object.assign(existing, author) : { ...author, id: nextId("aut") };
      if (!existing) db.blogAuthors.push(saved);
      record(ctx, existing ? "blog.author_updated" : "blog.author_created", { type: "post", id: saved.id, label: saved.name });
      return structuredClone(saved);
    },
    async slugAvailable(slug, locale, excludeId) {
      return !db.blogPosts.some((post) => post.slug === slug && post.locale === locale && post.id !== excludeId);
    },
  },

  support: {
    async tickets(query) {
      const items = db.tickets.filter(
        (ticket) =>
          matchesText(query, ticket.number, ticket.subject, ticket.requesterName, ticket.reservationCode) &&
          (!query.status || oneIn(query.status, ticket.status)) &&
          (!query.type || oneIn(query.type, ticket.category)) &&
          (!query.role || (query.role === "unassigned" ? ticket.assigneeId === null : ticket.assigneeId === query.role)),
      );
      return structuredClone(paginate(items.map((ticket) => omit(ticket, ["messages", "notes"])), query, "updatedAt"));
    },
    async ticket(id) {
      const ticket = db.tickets.find((item) => item.id === id);
      return ticket ? structuredClone(ticket) : null;
    },
    async reply(id, body, ctx) {
      const ticket = find(db.tickets, id);
      const message = { id: nextId("msg"), authorName: ctx.actor.name, fromStaff: true, body, at: now() };
      ticket.messages.push(message);
      ticket.updatedAt = message.at;
      if (ticket.status === "open") ticket.status = "pending";
      record(ctx, "ticket.replied", { type: "ticket", id, label: ticket.number });
      return message;
    },
    async addNote(id, body, ctx) {
      const ticket = find(db.tickets, id);
      const note = { id: nextId("note"), authorName: ctx.actor.name, fromStaff: true, body, at: now() };
      ticket.notes.push(note);
      record(ctx, "ticket.note_added", { type: "ticket", id, label: ticket.number });
      return note;
    },
    async update(id, patch, ctx) {
      const ticket = find(db.tickets, id);
      const before = { status: ticket.status, priority: ticket.priority, assigneeName: ticket.assigneeName };
      if (patch.status) ticket.status = patch.status;
      if (patch.priority) ticket.priority = patch.priority;
      if (patch.assigneeId !== undefined) {
        const assignee = patch.assigneeId ? find(db.adminAccounts, patch.assigneeId) : null;
        ticket.assigneeId = assignee?.id ?? null;
        ticket.assigneeName = assignee?.name ?? null;
      }
      ticket.updatedAt = now();
      record(ctx, "ticket.updated", { type: "ticket", id, label: ticket.number }, { changes: diff(before, { status: ticket.status, priority: ticket.priority, assigneeName: ticket.assigneeName }) });
      return structuredClone(omit(ticket, ["messages", "notes"]));
    },
    async conversations(query) {
      const items = db.conversations.filter(
        (conversation) =>
          matchesText(query, conversation.hostName, conversation.guestName, conversation.listingTitle) &&
          (!query.status || oneIn(query.status, conversation.status)) &&
          (!query.type || conversation.flags.some((flag) => oneIn(query.type, flag))) &&
          (!query.hostId || conversation.hostId === query.hostId) &&
          (!query.guestId || conversation.guestId === query.guestId),
      );
      return structuredClone(paginate(items, query, "lastMessageAt"));
    },
    async openConversation(id, ctx) {
      const conversation = find(db.conversations, id);
      record(ctx, "conversation.accessed", { type: "conversation", id, label: `${conversation.hostName} ↔ ${conversation.guestName}` }, { sensitive: true });
      return structuredClone({ conversation: withBooking(conversation), messages: db.conversationMessages.get(id) ?? [] });
    },
    async replyConversation(id, body, ctx) {
      const conversation = find(db.conversations, id);
      const message = { id: nextId("cmsg"), sender: "support" as const, senderName: `${ctx.actor.name} (Stayverz support)`, body, at: now(), hidden: false, flags: [] };
      db.conversationMessages.get(id)?.push(message);
      conversation.messageCount += 1;
      conversation.lastMessageAt = message.at;
      record(ctx, "conversation.replied", { type: "conversation", id, label: `${conversation.hostName} ↔ ${conversation.guestName}` }, { sensitive: true });
      return message;
    },
    async moderateConversation(id, status, ctx) {
      const conversation = find(db.conversations, id);
      const before = conversation.status;
      conversation.status = status;
      record(ctx, `conversation.${status === "active" ? "cleared" : status}`, { type: "conversation", id, label: `${conversation.hostName} ↔ ${conversation.guestName}` }, { changes: [{ field: "status", from: before, to: status }] });
      return structuredClone(conversation);
    },
    async moderateMessage(conversationId, messageId, hidden, ctx) {
      const conversation = find(db.conversations, conversationId);
      const message = find(db.conversationMessages.get(conversationId) ?? [], messageId);
      message.hidden = hidden;
      record(ctx, hidden ? "conversation.message_hidden" : "conversation.message_restored", { type: "conversation", id: conversationId, label: `${conversation.hostName} ↔ ${conversation.guestName}` }, { sensitive: true, changes: [{ field: messageId, from: hidden ? "visible" : "hidden", to: hidden ? "hidden" : "visible" }] });
      return structuredClone(message);
    },
    async inbox(query) {
      const text = query.q?.trim().toLowerCase() ?? "";
      return structuredClone(
        db.conversations
          .filter((conversation) => chatMatches(conversation, query.filter))
          .filter((conversation) => {
            if (!text) return true;
            // Name, email and phone of each participant, plus the booking reference and property.
            const people = [conversation.hostId, conversation.guestId, conversation.party?.id ?? ""].map((id) => db.users.find((user) => user.id === id)).filter((user) => user !== undefined);
            const digits = text.replace(/\D/g, "");
            return (
              [conversation.hostName, conversation.guestName, conversation.listingTitle, conversation.bookingCode ?? "", conversation.party?.name ?? "", ...people.map((user) => user.email)].some((value) => value.toLowerCase().includes(text)) ||
              (digits.length >= 4 && people.some((user) => (user.phone ?? "").replace(/\D/g, "").includes(digits)))
            );
          })
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
          .map((conversation) => {
            const last = [...(db.conversationMessages.get(conversation.id) ?? [])].reverse().find((message) => !message.internal && message.sender !== "system");
            return { ...withBooking(conversation), preview: query.withPreview && last ? (last.attachments?.length && !last.body ? last.attachments[0]!.name : last.body) : null, previewSender: query.withPreview ? (last?.sender ?? null) : null };
          }),
      );
    },
    async conversationUpdates(id, since) {
      const conversation = find(db.conversations, id);
      return structuredClone({ conversation: withBooking(conversation), messages: (db.conversationMessages.get(id) ?? []).filter((message) => message.at > since) });
    },
    async markConversationRead(id) {
      const conversation = find(db.conversations, id);
      if (conversation.unread) {
        conversation.unread = 0;
        persistAdminStore();
      }
    },
    async setIntervention(id, on, ctx) {
      const conversation = find(db.conversations, id);
      if ((conversation.intervention ?? false) === on) return structuredClone(conversation);
      conversation.intervention = on;
      const notice: ConversationMessage = { id: nextId("cmsg"), sender: "system", senderName: "Stayverz", body: on ? "intervention_on" : "intervention_off", at: now(), hidden: false, flags: [] };
      db.conversationMessages.get(id)?.push(notice);
      record(ctx, on ? "conversation.intervention_on" : "conversation.intervention_off", { type: "conversation", id, label: chatLabel(conversation) }, { sensitive: true, changes: [{ field: "intervention", from: on ? "off" : "on", to: on ? "on" : "off" }] });
      return structuredClone(conversation);
    },
    async sendSupportMessage(id, body, attachments, ctx) {
      const conversation = find(db.conversations, id);
      if (!conversation.intervention) conflict("intervention", "Turn on intervention to write in this conversation.");
      const message: ConversationMessage = { id: nextId("cmsg"), sender: "support", senderName: "Stayverz Support", body, at: now(), hidden: false, flags: [], ...(attachments.length ? { attachments } : {}) };
      db.conversationMessages.get(id)?.push(message);
      conversation.messageCount += 1;
      conversation.lastMessageAt = message.at;
      record(ctx, "conversation.support_message", { type: "conversation", id, label: chatLabel(conversation) }, { sensitive: true });
      return structuredClone(message);
    },
    async addConversationNote(id, body, ctx) {
      const conversation = find(db.conversations, id);
      const message: ConversationMessage = { id: nextId("cmsg"), sender: "support", senderName: ctx.actor.name, body, at: now(), hidden: false, flags: [], internal: true };
      db.conversationMessages.get(id)?.push(message);
      record(ctx, "conversation.note_added", { type: "conversation", id, label: chatLabel(conversation) }, { sensitive: true });
      return structuredClone(message);
    },
    async setMessaging(id, suspended, ctx) {
      const conversation = find(db.conversations, id);
      conversation.messagingSuspended = suspended;
      record(ctx, suspended ? "conversation.messaging_suspended" : "conversation.messaging_restored", { type: "conversation", id, label: chatLabel(conversation) }, { changes: [{ field: "messaging", from: suspended ? "on" : "suspended", to: suspended ? "suspended" : "on" }] });
      return structuredClone(conversation);
    },
    async resolveReport(id, ctx) {
      const conversation = find(db.conversations, id);
      if (!conversation.flags.includes("reported")) conflict("report", "There is no open report.");
      conversation.flags = conversation.flags.filter((flag) => flag !== "reported");
      if (conversation.status === "flagged" && conversation.flags.length === 0) conversation.status = "active";
      record(ctx, "conversation.report_resolved", { type: "conversation", id, label: chatLabel(conversation) }, { changes: [{ field: "flags", from: "reported", to: conversation.flags.join(", ") || "none" }] });
      return structuredClone(conversation);
    },
    async conversationHistory(id) {
      find(db.conversations, id);
      return structuredClone(db.audit.filter((entry) => entry.targetType === "conversation" && entry.targetId === id).slice(0, 50));
    },
  },

  settings: {
    async get() {
      return structuredClone(settings);
    },
    async save(section, values, ctx) {
      const before = settings[section];
      settings = { ...settings, [section]: structuredClone(values) };
      record(ctx, `settings.${section}_updated`, { type: "settings", id: section, label: section }, { changes: diff(before, values), sensitive: section === "security" || section === "commission" });
      return structuredClone(settings);
    },
    async theme() {
      return { ...db.theme };
    },
    async saveTheme(next, ctx) {
      const before = { ...db.theme };
      Object.assign(db.theme, next);
      record(ctx, "settings.theme_updated", { type: "settings", id: "theme", label: "Theme" }, { changes: diff(before, db.theme), sensitive: true });
      return { ...db.theme };
    },
    async languages() {
      return languageRows();
    },
    async setLanguageEnabled(code, enabled, ctx) {
      const language = db.languages.find((item) => item.code === code) ?? notFound();
      if (!enabled && (language.code === "en" || language.isDefault)) conflict("code", "English and the default language cannot be disabled.");
      language.enabled = enabled;
      record(ctx, enabled ? "language.enabled" : "language.disabled", { type: "language", id: code, label: language.label }, { sensitive: true });
      return languageRows();
    },
    async setDefaultLanguage(code, ctx) {
      const language = db.languages.find((item) => item.code === code) ?? notFound();
      if (!language.enabled) conflict("code", "Enable the language first.");
      const before = db.languages.find((item) => item.isDefault)?.code ?? "—";
      for (const item of db.languages) item.isDefault = item.code === code;
      record(ctx, "language.default_changed", { type: "language", id: code, label: language.label }, { sensitive: true, changes: [{ field: "default", from: before, to: code }] });
      return languageRows();
    },
    async missingTranslations(code) {
      const english = flatten(en);
      const own = code === "bn" ? flatten(bn) : code === "en" ? english : new Map<string, string>();
      const overrides = translationOverrides.get(code) ?? new Map<string, string>();
      return [...english.entries()].map(([key, text]) => ({ key, english: text, current: overrides.get(key) ?? own.get(key) ?? "" })).filter((row) => !row.current);
    },
    async saveTranslation(code, key, text, ctx) {
      if (!flatten(en).has(key)) conflict("key", "Unknown key.");
      const map = translationOverrides.get(code) ?? new Map<string, string>();
      map.set(key, text);
      translationOverrides.set(code, map);
      record(ctx, "translation.updated", { type: "language", id: code, label: key }, { changes: [{ field: key, from: "—", to: text }] });
    },
  },

  listingConfig: {
    async get() {
      return structuredClone(currentListingConfig());
    },
    async save(input, ctx) {
      const before = currentListingConfig();
      const listingConfig: ListingConfig = { ...structuredClone(input), updatedAt: now(), updatedBy: ctx.actor.name };
      replaceListingConfig(listingConfig);
      const changes = (Object.keys(input) as (keyof typeof input)[])
        .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(input[key]))
        .map((key) => ({ field: key, from: "…", to: "changed" }));
      record(ctx, "listing_config.updated", { type: "settings", id: "listing-config", label: "Listing configuration" }, { changes });
      return structuredClone(listingConfig);
    },
  },

  async search(q, groups) {
    const text = q.trim().toLowerCase();
    if (text.length < 2) return [];
    const has = (...fields: (string | null | undefined)[]) => fields.some((field) => field?.toLowerCase().includes(text));
    const hits: SearchHit[] = [];
    const take = <T>(group: SearchHit["group"], items: T[], match: (item: T) => boolean, hit: (item: T) => Omit<SearchHit, "group">) => {
      if (!groups.includes(group)) return;
      for (const item of items.filter(match).slice(0, 5)) hits.push({ group, ...hit(item) });
    };
    take("users", db.users, (user) => has(user.name, user.email, user.phone, user.id), (user) => ({ id: user.id, title: user.name, subtitle: user.email, status: user.status, href: `/admin/users/${user.id}` }));
    take("listings", db.listings, (listing) => has(listing.title, listing.hostName, listing.area, listing.id), (listing) => ({ id: listing.id, title: listing.title, subtitle: `${listing.hostName} · ${listing.area}, ${listing.city}`, status: listing.status, href: `/admin/listings/${listing.id}` }));
    take("reservations", db.reservations, (reservation) => has(reservation.code, reservation.guestName, reservation.hostName, reservation.listingTitle), (reservation) => ({ id: reservation.id, title: reservation.code, subtitle: `${reservation.guestName} · ${reservation.listingTitle}`, status: reservation.status, href: `/admin/reservations/${reservation.id}` }));
    take("transactions", db.transactions, (transaction) => has(transaction.reference, transaction.hostName, transaction.guestName), (transaction) => ({ id: transaction.id, title: transaction.reference, subtitle: transaction.hostName, status: transaction.status, href: `/admin/finance/transactions/${transaction.id}` }));
    take("posts", db.blogPosts, (post) => has(post.title, post.slug, post.seo.focusKeyword), (post) => ({ id: post.id, title: post.title, subtitle: `/${post.locale}/${post.slug}`, status: post.status, href: `/admin/blog/${post.id}` }));
    take("tickets", db.tickets, (ticket) => has(ticket.number, ticket.subject, ticket.requesterName), (ticket) => ({ id: ticket.id, title: ticket.subject, subtitle: `${ticket.number} · ${ticket.requesterName}`, status: ticket.status, href: `/admin/support/${ticket.id}` }));
    return structuredClone(hits);
  },

  admins: {
    async list() {
      return structuredClone(db.adminAccounts);
    },
    async activity() {
      const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
      const week = since(7);
      const month = since(30);
      return db.adminAccounts.map((account) => {
        const mine = db.audit.filter((entry) => entry.actor.id === account.id);
        const recent = mine.filter((entry) => new Date(entry.at).toISOString() >= month);
        const counts = new Map<string, number>();
        for (const entry of recent) counts.set(entry.action, (counts.get(entry.action) ?? 0) + 1);
        return {
          id: account.id,
          name: account.name,
          email: account.email,
          role: account.role,
          status: account.status,
          lastActiveAt: account.lastActiveAt,
          lastActionAt: mine.map((entry) => entry.at).sort().at(-1) ?? null,
          actions7d: recent.filter((entry) => new Date(entry.at).toISOString() >= week).length,
          actions30d: recent.length,
          sensitive30d: recent.filter((entry) => entry.sensitive).length,
          topActions: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([action, count]) => ({ action, count })),
        };
      });
    },
    async invite(input, ctx) {
      if (db.adminAccounts.some((account) => account.email.toLowerCase() === input.email.toLowerCase())) conflict("email", "This email already has an admin account.");
      const template = input.templateId ? roleTemplates.find((item) => item.id === input.templateId && item.active && !item.superAdmin) : undefined;
      if (input.templateId && !template) conflict("templateId", "Pick an active template that can be given to an Admin.");
      const permissions = input.permissions.filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
      const overrides = template
        ? { granted: permissions.filter((permission) => !template.permissions.includes(permission)), revoked: template.permissions.filter((permission) => !permissions.includes(permission)) }
        : { granted: permissions, revoked: [] };
      const account = { id: nextId("adm"), name: input.name, email: input.email, role: "admin" as const, status: "invited" as const, permissions: effectivePermissions(template?.permissions ?? [], overrides), templateId: template?.id ?? null, overrides, lastActiveAt: null, createdAt: now() };
      db.adminAccounts.push(account);
      record(ctx, "admin.invited", { type: "admin", id: account.id, label: account.name }, { sensitive: true, changes: [{ field: "permissions", from: "—", to: account.permissions.join(", ") }] });
      return structuredClone(account);
    },
    async setPermissions(id, permissions, ctx) {
      const account = find(db.adminAccounts, id);
      if (account.role === "super_admin") conflict("permissions", "Super Admin permissions cannot be changed.");
      const before = account.permissions.join(", ");
      account.permissions = permissions.filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
      account.templateId = null;
      account.overrides = { granted: [...account.permissions], revoked: [] };
      record(ctx, "admin.permissions_changed", { type: "admin", id, label: account.name }, { sensitive: true, changes: [{ field: "permissions", from: before, to: account.permissions.join(", ") }] });
      return structuredClone(account);
    },
    async setAccess(id, access, ctx) {
      const account = find(db.adminAccounts, id);
      if (account.role === "super_admin") conflict("permissions", "Super Admin permissions cannot be changed.");
      if (id === ctx.actor.id) conflict("permissions", "You cannot change your own permissions.");
      const template = access.templateId ? roleTemplates.find((item) => item.id === access.templateId) : null;
      if (access.templateId && (!template || template.superAdmin)) conflict("templateId", "Pick a template that can be given to an Admin.");
      if (template && !template.active && template.id !== account.templateId) conflict("templateId", "This template is switched off.");
      const before = { template: account.templateId ?? "custom", permissions: account.permissions.join(", ") };
      const clean = (list: AdminPermission[]) => list.filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
      account.templateId = template?.id ?? null;
      account.overrides = template
        ? { granted: clean(access.overrides.granted).filter((permission) => !template.permissions.includes(permission)), revoked: access.overrides.revoked.filter((permission) => template.permissions.includes(permission)) }
        : { granted: clean(access.overrides.granted), revoked: [] };
      account.permissions = effectivePermissions(template?.permissions ?? [], account.overrides);
      record(ctx, "admin.access_changed", { type: "admin", id, label: account.name }, {
        sensitive: true,
        changes: [
          { field: "template", from: before.template, to: account.templateId ?? "custom" },
          { field: "permissions", from: before.permissions, to: account.permissions.join(", ") },
        ],
      });
      return structuredClone(account);
    },
    async templates() {
      return structuredClone(roleTemplates);
    },
    async saveTemplate(id, input, ctx) {
      const name = input.name.trim();
      if (roleTemplates.some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) conflict("name", "Another template has this name.");
      const permissions = input.permissions.filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
      let template: AdminRoleTemplate;
      if (id) {
        template = find(roleTemplates, id);
        if (template.superAdmin) conflict("permissions", "The Super Admin template cannot be changed.");
        const before = { ...template };
        Object.assign(template, { name, nameBn: input.nameBn.trim(), description: input.description.trim(), permissions, updatedAt: now() });
        // Accounts on this template follow it; their own overrides stay.
        for (const account of db.adminAccounts) if (account.templateId === id && account.role !== "super_admin") account.permissions = effectivePermissions(permissions, account.overrides ?? { granted: [], revoked: [] });
        record(ctx, "admin.template_updated", { type: "admin", id, label: name }, { sensitive: true, changes: diff({ name: before.name, permissions: before.permissions }, { name, permissions }) });
      } else {
        template = { id: nextId("tpl"), name, nameBn: input.nameBn.trim(), description: input.description.trim(), permissions, active: true, builtIn: false, superAdmin: false, updatedAt: now() };
        roleTemplates.push(template);
        record(ctx, "admin.template_created", { type: "admin", id: template.id, label: name }, { sensitive: true, changes: [{ field: "permissions", from: "—", to: permissions.join(", ") }] });
      }
      return structuredClone(template);
    },
    async setTemplateActive(id, active, ctx) {
      const template = find(roleTemplates, id);
      if (template.superAdmin) conflict("active", "The Super Admin template cannot be switched off.");
      template.active = active;
      template.updatedAt = now();
      record(ctx, active ? "admin.template_activated" : "admin.template_deactivated", { type: "admin", id, label: template.name }, { sensitive: true, changes: [{ field: "active", from: String(!active), to: String(active) }] });
      return structuredClone(template);
    },
    async resetTwoFactor(id, ctx) {
      const account = find(db.adminAccounts, id);
      if (id === ctx.actor.id) conflict("twoFactor", "You cannot reset your own two-step sign-in.");
      twoFactor.delete(id);
      for (const key of verifiedSessions.keys()) if (key.startsWith(`${id}:`)) verifiedSessions.delete(key);
      account.twoFactorEnabled = false;
      record(ctx, "admin.two_factor_reset", { type: "admin", id, label: account.name }, { sensitive: true, changes: [{ field: "twoFactor", from: "on", to: "off" }] });
      return structuredClone(account);
    },
    async setStatus(id, status, ctx) {
      const account = find(db.adminAccounts, id);
      if (account.role === "super_admin") conflict("status", "A Super Admin account cannot be disabled here.");
      const before = account.status;
      account.status = status;
      record(ctx, `admin.${status}`, { type: "admin", id, label: account.name }, { sensitive: true, changes: [{ field: "status", from: before, to: status }] });
      return structuredClone(account);
    },
  },

  twoFactor: {
    async status(user, sessionKey) {
      return twoFactorStatus(user.id, sessionKey);
    },
    async enroll(user) {
      let entry = twoFactor.get(user.id);
      if (entry?.enabledAt) conflict("code", "Two-step sign-in is already set up.");
      if (!entry) {
        entry = { secret: newTotpSecret(), enabledAt: null, failures: 0, lockedUntil: null };
        twoFactor.set(user.id, entry);
        persistAdminStore();
      }
      return { secret: entry.secret, otpauthUri: otpauthUri(entry.secret, user.email, siteConfig.name) };
    },
    async verify(user, sessionKey, code) {
      const entry = twoFactor.get(user.id);
      if (!entry) conflict("code", "Set up an authenticator app first.");
      const { actor, target } = twoFactorParties(user);
      assertNotLocked(entry);
      const kind = checkSecondFactor(entry, code);
      if (!kind || (kind === "recovery" && !entry.enabledAt)) failCode(entry, user);
      entry.failures = 0;
      entry.lockedUntil = null;
      let recoveryCodes: string[] | undefined;
      if (!entry.enabledAt) {
        entry.enabledAt = now();
        recoveryCodes = newRecoveryCodes(entry);
        const account = db.adminAccounts.find((item) => item.id === user.id);
        if (account) account.twoFactorEnabled = true;
        record({ actor, reason: "Authenticator app set up" }, "admin.two_factor_enabled", target, { sensitive: true, changes: [{ field: "twoFactor", from: "off", to: "on" }] });
      } else if (kind === "recovery") {
        record({ actor, reason: "Signed in with a recovery code" }, "admin.two_factor_recovery_used", target, { sensitive: true, changes: [{ field: "recoveryCodesLeft", from: String((entry.recovery?.length ?? 0) + 1), to: String(entry.recovery?.length ?? 0) }] });
      }
      for (const [key, expires] of verifiedSessions) if (expires < Date.now()) verifiedSessions.delete(key);
      verifiedSessions.set(`${user.id}:${sessionKey}`, Date.now() + VERIFIED_FOR_MS);
      persistAdminStore();
      return { ...twoFactorStatus(user.id, sessionKey), ...(recoveryCodes ? { recoveryCodes } : {}) };
    },
    async regenerateRecoveryCodes(user, sessionKey, code) {
      const entry = twoFactor.get(user.id);
      if (!entry?.enabledAt) conflict("code", "Two-step sign-in is not set up.");
      assertNotLocked(entry);
      if (!/^\d{6}$/.test(code) || checkSecondFactor(entry, code) !== "totp") failCode(entry, user);
      const recoveryCodes = newRecoveryCodes(entry);
      const { actor, target } = twoFactorParties(user);
      record({ actor, reason: "New recovery codes" }, "admin.two_factor_recovery_regenerated", target, { sensitive: true });
      return { ...twoFactorStatus(user.id, sessionKey), recoveryCodes };
    },
    async disable(user, sessionKey, code) {
      const entry = twoFactor.get(user.id);
      if (!entry?.enabledAt) conflict("code", "Two-step sign-in is not set up.");
      if (settings.security.requireTwoFactor) conflict("code", "The platform requires two-step sign-in for staff.");
      assertNotLocked(entry);
      if (!/^\d{6}$/.test(code) || checkSecondFactor(entry, code) !== "totp") failCode(entry, user);
      twoFactor.delete(user.id);
      const account = db.adminAccounts.find((item) => item.id === user.id);
      if (account) account.twoFactorEnabled = false;
      const { actor, target } = twoFactorParties(user);
      record({ actor, reason: "Turned off by the account owner" }, "admin.two_factor_disabled", target, { sensitive: true, changes: [{ field: "twoFactor", from: "on", to: "off" }] });
      return twoFactorStatus(user.id, sessionKey);
    },
  },

  audit: {
    async list(query) {
      const items = db.audit.filter(
        (entry) =>
          matchesText(query, entry.action, entry.targetLabel, entry.actor.name, entry.reason, entry.targetId) &&
          (!query.type || oneIn(query.type, entry.targetType)) &&
          (!query.status || (query.status === "sensitive" ? entry.sensitive : entry.actor.id === query.status)) &&
          (!query.hostId || entry.targetId === query.hostId || entry.onBehalfOf?.id === query.hostId) &&
          inRange(query, entry.at),
      );
      return structuredClone(paginate(items, query, "at"));
    },
  },
};

export const mockPublicBlogService: PublicBlogService = {
  async posts(locale) {
    return db.blogPosts
      .filter((post) => post.locale === locale && isDue(post))
      .sort((a, b) => (b.publishedAt ?? b.publishAt ?? "").localeCompare(a.publishedAt ?? a.publishAt ?? ""))
      .map(toPublic);
  },
  async post(slug, locale) {
    const post = db.blogPosts.find((item) => item.locale === locale && isDue(item) && liveCopy(item).slug === slug);
    return post ? toPublic(post) : null;
  },
};

/** Theme overrides saved in the admin console, so the mock platform config reflects them. */
export function mockThemeTokens(): Record<string, string> {
  const tokens: Record<string, string> = {};
  if (db.theme.primary !== "#cc4a17") tokens.primary = db.theme.primary;
  if (db.theme.accent !== "#0e7c79") tokens.accent = db.theme.accent;
  return tokens;
}
