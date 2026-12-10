import "server-only";

/*
 * File: services/stayverz/support.ts — the admin console's support desk on the Stayverz API (web Sprint 8).
 *
 * Why: support cases opened by guests and hosts (from a booking or inquiry chat, or urgent help during a stay) move
 * from sample data to the real API. Staff see the queue, open a case with the member's contacts, the booking and the
 * conversation, and answer in that conversation, keep internal notes, take or hand over the case and change its
 * status or priority.
 *
 * API endpoints used:
 *   GET   /v1/admin/support/desk                  queue: q, status (active | all | one), priority, category, assigned, overdue
 *   GET   /v1/admin/support/desk/:id              one case with member, booking, messages, notes, saved replies, staff
 *   POST  /v1/admin/support/cases/:id/reply       { body?, savedReplyId?, lang? } — the member sees it in the chat
 *   POST  /v1/admin/support/cases/:id/notes       { body } — staff only
 *   POST  /v1/admin/support/cases/:id/assign      { staffId | null }
 *   PATCH /v1/admin/support/cases/:id             { status, priority? }
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { ListQuery, Page } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull } from "./parse";

type Ref = { id: string; displayName: string | null } | null;
const ref = (value: unknown): Ref => (obj(value).id ? { id: str(obj(value).id), displayName: strOrNull(obj(value).displayName) } : null);
const enc = encodeURIComponent;

export interface SupportCaseRow {
  id: string;
  code: string;
  kind: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  booking: { id: string; code: string } | null;
  requester: { id: string; displayName: string; role: string };
  assignee: Ref;
  firstResponseDueAt: string;
  firstResponseAt: string | null;
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeskQuery extends ListQuery {
  priority?: string;
  category?: string;
  assigned?: string;
  overdue?: boolean;
}

export async function supportDesk(query: DeskQuery): Promise<Page<SupportCaseRow> & { counts: Record<string, number> }> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.status) q.status = query.status;
  if (query.priority) q.priority = query.priority;
  if (query.category) q.category = query.category;
  if (query.assigned) q.assigned = query.assigned;
  if (query.overdue) q.overdue = "true";
  const body = obj(await apiRequest("/v1/admin/support/desk", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const c = obj(row);
      const r = obj(c.requester);
      const b = c.booking ? obj(c.booking) : null;
      return {
        id: str(c.id), code: str(c.code), kind: str(c.kind), category: str(c.category), priority: str(c.priority), status: str(c.status), subject: str(c.subject),
        booking: b ? { id: str(b.id), code: str(b.code) } : null,
        requester: { id: str(r.id), displayName: str(r.displayName), role: str(r.role) },
        assignee: ref(c.assignee), firstResponseDueAt: str(c.firstResponseDueAt), firstResponseAt: strOrNull(c.firstResponseAt), overdue: bool(c.overdue),
        createdAt: str(c.createdAt), updatedAt: str(c.updatedAt),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: Object.fromEntries(Object.entries(obj(body.counts)).map(([k, v]) => [k, num(v)])),
  };
}

export interface SupportCase {
  id: string;
  code: string;
  kind: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  requester: { id: string; displayName: string | null; role: string; email: string | null; phone: string | null; identityVerified: boolean; status: string | null };
  assignee: Ref;
  booking: { id: string; code: string; status: string; checkIn: IsoDate; checkOut: IsoDate; listing: { id: string; title: string } } | null;
  canReply: boolean;
  firstResponseDueAt: string;
  firstResponseAt: string | null;
  overdue: boolean;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  messages: { id: string; body: string | null; hasMedia: boolean; side: "member" | "staff" | "ai" | "system"; sender: Ref; held: boolean; unsent: boolean; createdAt: string }[];
  notes: { id: string; body: string; author: Ref; createdAt: string }[];
  savedReplies: { id: string; title: string; bodyEn: string; bodyBn: string | null; category: string | null }[];
  staff: { id: string; displayName: string }[];
}

export async function supportCase(id: string): Promise<SupportCase | null> {
  try {
    const c = obj(await apiRequest(`/v1/admin/support/desk/${enc(id)}`));
    const r = obj(c.requester);
    const b = c.booking ? obj(c.booking) : null;
    return {
      id: str(c.id), code: str(c.code), kind: str(c.kind), category: str(c.category), priority: str(c.priority), status: str(c.status), subject: str(c.subject), description: str(c.description),
      requester: { id: str(r.id), displayName: strOrNull(r.displayName), role: str(r.role), email: strOrNull(r.email), phone: strOrNull(r.phone), identityVerified: bool(r.identityVerified), status: strOrNull(r.status) },
      assignee: ref(c.assignee),
      booking: b
        ? { id: str(b.id), code: str(b.code), status: str(b.status), checkIn: str(b.checkIn) as IsoDate, checkOut: str(b.checkOut) as IsoDate, listing: { id: str(obj(b.listing).id), title: str(obj(b.listing).title) } }
        : null,
      canReply: bool(c.canReply), firstResponseDueAt: str(c.firstResponseDueAt), firstResponseAt: strOrNull(c.firstResponseAt), overdue: bool(c.overdue),
      resolvedAt: strOrNull(c.resolvedAt), closedAt: strOrNull(c.closedAt), createdAt: str(c.createdAt),
      messages: list(c.messages).map((item) => {
        const m = obj(item);
        const side = str(m.side);
        return {
          id: str(m.id), body: strOrNull(m.body), hasMedia: bool(m.hasMedia), side: (["member", "staff", "ai", "system"].includes(side) ? side : "system") as SupportCase["messages"][number]["side"],
          sender: ref(m.sender), held: bool(m.held), unsent: bool(m.unsent), createdAt: str(m.createdAt),
        };
      }),
      notes: list(c.notes).map((item) => {
        const n = obj(item);
        return { id: str(n.id), body: str(n.body), author: ref(n.author), createdAt: str(n.createdAt) };
      }),
      savedReplies: list(c.savedReplies).map((item) => {
        const s = obj(item);
        return { id: str(s.id), title: str(s.title), bodyEn: str(s.bodyEn), bodyBn: strOrNull(s.bodyBn), category: strOrNull(s.category) };
      }),
      staff: list(c.staff).map((item) => ({ id: str(obj(item).id), displayName: str(obj(item).displayName) })),
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export async function replyToCase(id: string, input: { body?: string; savedReplyId?: string; lang?: "en" | "bn" }): Promise<void> {
  await apiRequest(`/v1/admin/support/cases/${enc(id)}/reply`, { method: "POST", body: input });
}

export async function noteOnCase(id: string, body: string): Promise<void> {
  await apiRequest(`/v1/admin/support/cases/${enc(id)}/notes`, { method: "POST", body: { body } });
}

export async function assignCase(id: string, staffId: string | null): Promise<void> {
  await apiRequest(`/v1/admin/support/cases/${enc(id)}/assign`, { method: "POST", body: { staffId } });
}

export async function setCaseStatus(id: string, status: string, priority?: string): Promise<void> {
  await apiRequest(`/v1/admin/support/cases/${enc(id)}`, { method: "PATCH", body: { status, ...(priority ? { priority } : {}) } });
}
