import "server-only";

/*
 * File: services/stayverz/chat.ts — conversations, the inbox and moderation on the Stayverz API (web Sprint 9).
 *
 * Why: the admin console's Conversations, Chat (inbox) and Moderation screens move from sample data to the real API.
 * Staff see every guest–host chat with names and counts (never the text in the list), open one only after giving a
 * reason that the API keeps in the audit log, work the Stayverz inbox (SMS, WhatsApp, Messenger, email, web chat),
 * release or remove messages the message guard held, and lift mutes.
 *
 * API endpoints used:
 *   GET  /v1/admin/chat-desk/conversations            list: q, kind (booking | inquiry), flagged, userId; counts
 *   POST /v1/admin/chat-desk/conversations/:id/open   { reason } — logged; people, booking, messages, guard log
 *   POST /v1/admin/conversations/:id/messages         { body } — staff writes into the chat (setting chat.admin_can_post)
 *   GET  /v1/admin/chat-desk/inbox                    inbox threads: q, status, channel; member names; counts
 *   GET  /v1/admin/inbox/:id/messages                 one inbox thread with contact and who replied
 *   POST /v1/admin/inbox/:id/messages                 { text } — reply on the thread's channel
 *   POST /v1/admin/inbox/:id/close | reopen           thread status
 *   POST /v1/admin/inbox/:id/takeover | resume        staff answer / the assistant answers again
 *   GET  /v1/admin/chat-desk/moderation               held messages with sender, strikes, mute and where; counts
 *   POST /v1/admin/chat/moderation/:id/release|remove deliver it / remove it (the sender gets a strike)
 *   GET  /v1/admin/chat-desk/restrictions             muted or warned members with recent guard events
 *   POST /v1/admin/chat/restrictions/:userId/unmute   lets them write again (strikes back to 0)
 *
 * Web Sprint 10 (the guard's Rules, Blocked and Log tabs):
 *   GET    /v1/admin/chat-desk/guard-rules            rules with last editor and 30-day hits; guard settings
 *   POST   /v1/admin/chat/guard-rules                 add a keyword or pattern rule
 *   PATCH  /v1/admin/chat/guard-rules/:id             change a rule (built-in: name, on/off, block or mask, phrases)
 *   DELETE /v1/admin/chat/guard-rules/:id             delete a custom rule
 *   POST   /v1/admin/chat/guard-rules/test            try a text (nothing is stored)
 *   GET    /v1/admin/chat-desk/blocked-senders        blocks in force: q, kind; names; counts
 *   POST   /v1/admin/chat/blocked-senders             block a member, phone, email or web visitor
 *   DELETE /v1/admin/chat/blocked-senders/:id         unblock
 *   GET    /v1/admin/chat-desk/guard-events           the guard log: kind, action, from / to, q; names; counts
 */
import { apiRequest } from "@/lib/api/client";
import type { ListQuery, Page } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull } from "./parse";

const enc = encodeURIComponent;
type Person = { id: string; displayName: string | null } | null;
const person = (value: unknown): Person => (value && obj(value).id ? { id: str(obj(value).id), displayName: strOrNull(obj(value).displayName) } : null);
const counts = (value: unknown): Record<string, number> => Object.fromEntries(Object.entries(obj(value)).map(([k, v]) => [k, num(v)]));

// ───────────────────────── guest–host conversations ─────────────────────────

export interface ChatRow {
  id: string;
  kind: string;
  assistant: string;
  booking: { id: string; code: string; status: string } | null;
  listing: { id: string; title: string } | null;
  guest: Person;
  host: Person;
  messageCount: number;
  heldCount: number;
  flagCount: number;
  flags: string[];
  flagged: boolean;
  lastMessageAt: string | null;
}

export interface ChatListQuery extends ListQuery {
  kind?: string;
  flagged?: boolean;
  userId?: string;
}

export async function chatConversations(query: ChatListQuery): Promise<Page<ChatRow> & { counts: Record<string, number> }> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.kind) q.kind = query.kind;
  if (query.flagged) q.flagged = "true";
  if (query.userId) q.userId = query.userId;
  const body = obj(await apiRequest("/v1/admin/chat-desk/conversations", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const c = obj(row);
      const b = c.booking ? obj(c.booking) : null;
      const l = c.listing ? obj(c.listing) : null;
      return {
        id: str(c.id), kind: str(c.kind), assistant: str(c.assistant),
        booking: b ? { id: str(b.id), code: str(b.code), status: str(b.status) } : null,
        listing: l ? { id: str(l.id), title: str(l.title) } : null,
        guest: person(c.guest), host: person(c.host),
        messageCount: num(c.messageCount), heldCount: num(c.heldCount), flagCount: num(c.flagCount),
        flags: list(c.flags).map((f) => str(f)), flagged: bool(c.flagged), lastMessageAt: strOrNull(c.lastMessageAt),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: counts(body.counts),
  };
}

export interface ChatMessage {
  id: string;
  /** guest | host | staff | ai | system */
  side: string;
  sender: Person;
  kind: string;
  body: string | null;
  cardType: string | null;
  hasFile: boolean;
  visibleTo: string | null;
  held: boolean;
  heldReason: string | null;
  masked: boolean;
  unsent: boolean;
  removed: boolean;
  createdAt: string;
}

export interface ChatGuardEvent {
  id: string;
  kind: string;
  action: string;
  rules: string[];
  excerpt: string | null;
  messageId: string | null;
  createdAt: string;
}

/** What the API returns once a staff member has given a reason to open a chat. */
export interface ChatView {
  id: string;
  kind: string;
  booking: { id: string; code: string; status: string; checkIn: string; checkOut: string } | null;
  listing: { id: string; title: string } | null;
  guest: Person;
  host: Person;
  participants: { userId: string; displayName: string | null; role: string; leftAt: string | null }[];
  messages: ChatMessage[];
  guardEvents: ChatGuardEvent[];
  canPost: boolean;
  reason: string;
}

export async function openChat(id: string, reason: string): Promise<ChatView> {
  const c = obj(await apiRequest(`/v1/admin/chat-desk/conversations/${enc(id)}/open`, { method: "POST", body: { reason } }));
  const b = c.booking ? obj(c.booking) : null;
  const l = c.listing ? obj(c.listing) : null;
  return {
    id: str(c.id), kind: str(c.kind),
    booking: b ? { id: str(b.id), code: str(b.code), status: str(b.status), checkIn: str(b.checkIn).slice(0, 10), checkOut: str(b.checkOut).slice(0, 10) } : null,
    listing: l ? { id: str(l.id), title: str(l.title) } : null,
    guest: person(c.guest), host: person(c.host),
    participants: list(c.participants).map((p) => ({ userId: str(obj(p).userId), displayName: strOrNull(obj(p).displayName), role: str(obj(p).role), leftAt: strOrNull(obj(p).leftAt) })),
    messages: list(c.messages).map((row) => {
      const m = obj(row);
      return {
        id: str(m.id), side: str(m.side), sender: person(m.sender), kind: str(m.kind), body: strOrNull(m.body), cardType: strOrNull(m.cardType),
        hasFile: bool(m.hasFile), visibleTo: strOrNull(m.visibleTo), held: bool(m.held), heldReason: strOrNull(m.heldReason), masked: bool(m.masked),
        unsent: bool(m.unsent), removed: bool(m.removed), createdAt: str(m.createdAt),
      };
    }),
    guardEvents: list(c.guardEvents).map((row) => {
      const e = obj(row);
      return { id: str(e.id), kind: str(e.kind), action: str(e.action), rules: list(e.rules).map((r) => str(r)), excerpt: strOrNull(e.excerpt), messageId: strOrNull(e.messageId), createdAt: str(e.createdAt) };
    }),
    canPost: bool(c.canPost), reason: str(c.reason),
  };
}

/** Staff writes into a guest–host chat; both sides see it as from Stayverz. */
export async function postToChat(id: string, body: string): Promise<void> {
  await apiRequest(`/v1/admin/conversations/${enc(id)}/messages`, { method: "POST", body: { body } });
}

// ───────────────────────── the Stayverz inbox ─────────────────────────

export interface InboxRow {
  id: string;
  channel: string;
  from: string | null;
  status: string;
  assistantMode: string;
  waiting: boolean;
  lastMessageAt: string | null;
  lastMessage: { body: string | null; direction: string | null } | null;
  contact: { name: string | null; phone: string | null; email: string | null; verifiedVia: string | null };
  member: Person;
  lastReplyBy: { name: string | null; at: string } | null;
}

const contactOf = (value: unknown) => {
  const c = obj(value);
  return { name: strOrNull(c.name), phone: strOrNull(c.phone), email: strOrNull(c.email), verifiedVia: strOrNull(c.verifiedVia) };
};

export async function chatInbox(query: ListQuery & { channel?: string }): Promise<Page<InboxRow> & { counts: Record<string, number> }> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.status) q.status = query.status;
  if (query.channel) q.channel = query.channel;
  const body = obj(await apiRequest("/v1/admin/chat-desk/inbox", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const c = obj(row);
      const last = c.lastMessage ? obj(c.lastMessage) : null;
      const reply = c.lastReplyBy ? obj(c.lastReplyBy) : null;
      return {
        id: str(c.id), channel: str(c.channel), from: strOrNull(c.from), status: str(c.status), assistantMode: str(obj(c.assistant).mode, "ai"),
        waiting: bool(c.waiting), lastMessageAt: strOrNull(c.lastMessageAt),
        lastMessage: last ? { body: strOrNull(last.body), direction: strOrNull(last.direction) } : null,
        contact: contactOf(c.contact), member: person(c.member),
        lastReplyBy: reply ? { name: strOrNull(reply.name), at: str(reply.at) } : null,
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: counts(body.counts),
  };
}

export interface InboxMessage {
  id: string;
  direction: string | null;
  body: string | null;
  isAi: boolean;
  held: boolean;
  repliedBy: string | null;
  createdAt: string;
}

export async function inboxThread(id: string): Promise<{ contact: ReturnType<typeof contactOf>; messages: InboxMessage[] }> {
  const body = obj(await apiRequest(`/v1/admin/inbox/${enc(id)}/messages`, { query: { limit: 100 } }));
  return {
    contact: contactOf(body.contact),
    messages: list(body.items).map((row) => {
      const m = obj(row);
      return { id: str(m.id), direction: strOrNull(m.direction), body: strOrNull(m.body), isAi: bool(m.isAi), held: bool(m.held), repliedBy: m.repliedBy ? strOrNull(obj(m.repliedBy).name) : null, createdAt: str(m.createdAt) };
    }),
  };
}

export async function inboxReply(id: string, text: string): Promise<void> {
  await apiRequest(`/v1/admin/inbox/${enc(id)}/messages`, { method: "POST", body: { text } });
}

/** close | reopen | takeover | resume */
export async function inboxStep(id: string, step: "close" | "reopen" | "takeover" | "resume"): Promise<void> {
  await apiRequest(`/v1/admin/inbox/${enc(id)}/${step}`, { method: "POST" });
}

// ───────────────────────── moderation ─────────────────────────

export interface HeldMessage {
  id: string;
  body: string | null;
  reason: string | null;
  heldAt: string;
  sender: { id: string; displayName: string | null; strikes: number; muted: boolean; mutedUntil: string | null } | null;
  visitor: { address: string | null; name: string | null } | null;
  conversation: { id: string; kind: string; channel: string | null; listing: { id: string; title: string | null } | null; booking: { id: string; code: string | null } | null };
}

export async function moderationQueue(query: ListQuery): Promise<Page<HeldMessage> & { counts: Record<string, number> }> {
  const body = obj(await apiRequest("/v1/admin/chat-desk/moderation", { query: { page: query.page, pageSize: query.pageSize } }));
  return {
    items: list(body.items).map((row) => {
      const m = obj(row);
      const s = m.sender ? obj(m.sender) : null;
      const v = m.visitor ? obj(m.visitor) : null;
      const c = obj(m.conversation);
      const l = c.listing ? obj(c.listing) : null;
      const b = c.booking ? obj(c.booking) : null;
      return {
        id: str(m.id), body: strOrNull(m.body), reason: strOrNull(m.reason), heldAt: str(m.heldAt),
        sender: s ? { id: str(s.id), displayName: strOrNull(s.displayName), strikes: num(s.strikes), muted: bool(s.muted), mutedUntil: strOrNull(s.mutedUntil) } : null,
        visitor: v ? { address: strOrNull(v.address), name: strOrNull(v.name) } : null,
        conversation: { id: str(c.id), kind: str(c.kind), channel: strOrNull(c.channel), listing: l ? { id: str(l.id), title: strOrNull(l.title) } : null, booking: b ? { id: str(b.id), code: strOrNull(b.code) } : null },
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: counts(body.counts),
  };
}

export async function decideHeld(id: string, decision: "release" | "remove"): Promise<void> {
  await apiRequest(`/v1/admin/chat/moderation/${enc(id)}/${decision}`, { method: "POST" });
}

export interface Restriction {
  userId: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  strikes: number;
  muted: boolean;
  mutedUntil: string | null;
  reason: string | null;
  updatedAt: string;
  recentEvents: { id: string; kind: string; action: string; excerpt: string | null; conversationId: string | null; createdAt: string }[];
}

export async function chatRestrictions(): Promise<{ items: Restriction[]; counts: Record<string, number> }> {
  const body = obj(await apiRequest("/v1/admin/chat-desk/restrictions"));
  return {
    items: list(body.items).map((row) => {
      const r = obj(row);
      return {
        userId: str(r.userId), displayName: strOrNull(r.displayName), email: strOrNull(r.email), phone: strOrNull(r.phone), strikes: num(r.strikes),
        muted: bool(r.muted), mutedUntil: strOrNull(r.mutedUntil), reason: strOrNull(r.reason), updatedAt: str(r.updatedAt),
        recentEvents: list(r.recentEvents).map((x) => {
          const e = obj(x);
          return { id: str(e.id), kind: str(e.kind), action: str(e.action), excerpt: strOrNull(e.excerpt), conversationId: strOrNull(e.conversationId), createdAt: str(e.createdAt) };
        }),
      };
    }),
    counts: counts(body.counts),
  };
}

export async function unmuteMember(userId: string): Promise<void> {
  await apiRequest(`/v1/admin/chat/restrictions/${enc(userId)}/unmute`, { method: "POST" });
}

// ───────────────────────── web Sprint 10: guard rules, blocked senders, log ─────────────────────────

export interface GuardRuleRow {
  id: string;
  code: string;
  name: string;
  /** phone | email | link | off_platform | address (built in) | keyword | pattern */
  kind: string;
  keywords: string[];
  pattern: string | null;
  /** block | mask */
  action: string;
  active: boolean;
  builtIn: boolean;
  updatedBy: Person;
  updatedAt: string;
  hits30d: number;
  lastHitAt: string | null;
}

export async function guardRules(): Promise<{ items: GuardRuleRow[]; settings: { key: string; value: unknown }[] }> {
  const body = obj(await apiRequest("/v1/admin/chat-desk/guard-rules"));
  return {
    items: list(body.items).map((row) => {
      const r = obj(row);
      return {
        id: str(r.id), code: str(r.code), name: str(r.name), kind: str(r.kind), keywords: list(r.keywords).map((k) => str(k)), pattern: strOrNull(r.pattern),
        action: str(r.action), active: bool(r.active), builtIn: bool(r.builtIn), updatedBy: person(r.updatedBy), updatedAt: str(r.updatedAt),
        hits30d: num(r.hits30d), lastHitAt: strOrNull(r.lastHitAt),
      };
    }),
    settings: list(body.settings).map((row) => ({ key: str(obj(row).key), value: obj(row).value })),
  };
}

export interface GuardRuleInput {
  code?: string;
  name?: string;
  kind?: "keyword" | "pattern";
  keywords?: string[];
  pattern?: string;
  action?: "block" | "mask";
  active?: boolean;
}

/** Adds a rule (no id) or changes one. */
export async function saveGuardRule(input: GuardRuleInput, id?: string): Promise<void> {
  if (id) await apiRequest(`/v1/admin/chat/guard-rules/${enc(id)}`, { method: "PATCH", body: input });
  else await apiRequest("/v1/admin/chat/guard-rules", { method: "POST", body: input });
}

export async function deleteGuardRule(id: string): Promise<void> {
  await apiRequest(`/v1/admin/chat/guard-rules/${enc(id)}`, { method: "DELETE" });
}

/** What the guard would do with a text: contact rules (block / mask / allow and the preview) and spam signals. */
export interface GuardTestResult {
  action: string;
  rules: string[];
  preview: string;
  spam: Record<string, unknown>;
}

export async function testGuard(text: string): Promise<GuardTestResult> {
  const body = obj(await apiRequest("/v1/admin/chat/guard-rules/test", { method: "POST", body: { text } }));
  const c = obj(body.contact);
  return { action: str(c.action), rules: list(c.rules).map((r) => str(r)), preview: str(c.preview), spam: obj(body.spam) };
}

export interface BlockRow {
  id: string;
  /** user | phone | email | visitor */
  kind: string;
  value: string;
  member: Person;
  reason: string | null;
  blockedBy: Person;
  createdAt: string;
  expiresAt: string | null;
}

export async function blockedSenders(query: ListQuery & { kind?: string }): Promise<Page<BlockRow> & { counts: Record<string, number> }> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.kind) q.kind = query.kind;
  const body = obj(await apiRequest("/v1/admin/chat-desk/blocked-senders", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const b = obj(row);
      return { id: str(b.id), kind: str(b.kind), value: str(b.value), member: person(b.member), reason: strOrNull(b.reason), blockedBy: person(b.blockedBy), createdAt: str(b.createdAt), expiresAt: strOrNull(b.expiresAt) };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: counts(body.counts),
  };
}

export async function blockSender(input: { kind: string; value: string; reason?: string; hours?: number }): Promise<void> {
  await apiRequest("/v1/admin/chat/blocked-senders", { method: "POST", body: input });
}

export async function unblockSender(id: string): Promise<void> {
  await apiRequest(`/v1/admin/chat/blocked-senders/${enc(id)}`, { method: "DELETE" });
}

export interface GuardLogRow {
  id: string;
  kind: string;
  action: string;
  rules: string[];
  score: number | null;
  excerpt: string | null;
  member: Person;
  visitor: string | null;
  conversationId: string | null;
  reviewedBy: Person;
  createdAt: string;
}

/** Dates come from ListQuery's from / to (YYYY-MM-DD, Dhaka time, both included). */
export interface GuardLogQuery extends ListQuery {
  kind?: string;
  action?: string;
}

export async function guardEvents(query: GuardLogQuery): Promise<Page<GuardLogRow> & { counts: Record<string, number> }> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  for (const key of ["q", "kind", "action", "from", "to"] as const) if (query[key]) q[key] = String(query[key]);
  const body = obj(await apiRequest("/v1/admin/chat-desk/guard-events", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const e = obj(row);
      return {
        id: str(e.id), kind: str(e.kind), action: str(e.action), rules: list(e.rules).map((r) => str(r)), score: e.score === null || e.score === undefined ? null : num(e.score),
        excerpt: strOrNull(e.excerpt), member: person(e.member), visitor: strOrNull(e.visitor), conversationId: strOrNull(e.conversationId), reviewedBy: person(e.reviewedBy), createdAt: str(e.createdAt),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: counts(body.counts),
  };
}
