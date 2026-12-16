"use server";

/*
 * File: features/admin/chat-live-actions.ts — conversations, inbox and moderation actions on the Stayverz API (web Sprint 9).
 *
 * Why: the live screens open a guest–host chat (with a reason the API keeps in the audit log), write into it when the
 * platform allows staff posts, answer and close inbox threads, take a thread over from the assistant or hand it back,
 * release or remove held messages and lift mutes. Each action checks the console permission, validates ids, calls
 * the API (which checks its own permission and audits); the dialog or button refreshes the page afterwards.
 *
 * Actions → API:
 *   openChatAction(id, reason)              POST /v1/admin/chat-desk/conversations/:id/open    chat.private (API chat.monitor)
 *   postChatAction(id, body)                POST /v1/admin/conversations/:id/messages          chat.private
 *   inboxReplyAction(id, { text })          POST /v1/admin/inbox/:id/messages                  support.manage (API inbox.reply)
 *   inboxStepAction(id, step)               POST /v1/admin/inbox/:id/close|reopen|takeover|resume
 *   heldAction(id, decision)                POST /v1/admin/chat/moderation/:id/release|remove  support.manage (API chat.moderate)
 *   unmuteAction(userId)                    POST /v1/admin/chat/restrictions/:userId/unmute
 *
 * Web Sprint 10 (guard rules, blocked senders; all need support.manage, API chat.moderate):
 *   addRuleAction(values)                   POST   /v1/admin/chat/guard-rules
 *   editRuleAction(id, builtIn, kind, values) PATCH /v1/admin/chat/guard-rules/:id
 *   ruleOnOffAction(id, active)             PATCH  /v1/admin/chat/guard-rules/:id  { active }
 *   deleteRuleAction(id)                    DELETE /v1/admin/chat/guard-rules/:id (custom rules only)
 *   testGuardAction(text)                   POST   /v1/admin/chat/guard-rules/test (nothing is stored)
 *   blockAction(values)                     POST   /v1/admin/chat/blocked-senders  { kind, value, reason, hours }
 *   blockMemberAction(userId, values)       POST   /v1/admin/chat/blocked-senders  { kind: user, value: userId, … }
 *   unblockAction(id)                       DELETE /v1/admin/chat/blocked-senders/:id
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import {
  blockSender,
  decideHeld,
  deleteGuardRule,
  inboxReply,
  inboxStep,
  openChat,
  postToChat,
  saveGuardRule,
  testGuard,
  unblockSender,
  unmuteMember,
  type ChatView,
  type GuardRuleInput,
  type GuardTestResult,
} from "@/services/stayverz/chat";
import type { AdminPermission } from "@/config/admin-permissions";

const ID = /^[0-9a-f-]{36}$/i;

/** Runs `work` for a staff member with `permission`; API errors become the message shown in the dialog. */
async function guarded<T>(permission: AdminPermission, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission(permission);
    const data = await work();
    return { ok: true, data };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function bad<T>(field = "", key: "admin.validation.badRequest" | "admin.desk.writeSomething" | "admin.chatDesk.reasonTooShort" = "admin.validation.badRequest"): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return field ? { ok: false, message: t(key), fieldErrors: { [field]: t(key) } } : { ok: false, message: t(key) };
}

/** Opens a guest–host chat; the reason (5–300 characters) goes into the API's audit log with the look. */
export async function openChatAction(id: string, reason: string): Promise<ActionResult<ChatView>> {
  const why = reason.trim();
  if (!ID.test(id)) return bad<ChatView>();
  if (why.length < 5 || why.length > 300) return bad<ChatView>("reason", "admin.chatDesk.reasonTooShort");
  return guarded("chat.private", () => openChat(id, why));
}

/** Writes into a guest–host chat as Stayverz (only when the setting chat.admin_can_post is on; the API says so otherwise). */
export async function postChatAction(id: string, body: string): Promise<ActionResult<null>> {
  const text = body.trim();
  if (!ID.test(id)) return bad<null>();
  if (!text || text.length > 4000) return bad<null>("body", "admin.desk.writeSomething");
  return guarded("chat.private", async () => {
    await postToChat(id, text);
    return null;
  });
}

/** Answers an inbox thread on its own channel (SMS, WhatsApp, Messenger, email or the web chat). */
export async function inboxReplyAction(id: string, values: Record<string, string>): Promise<ActionResult<null>> {
  const text = (values.text ?? "").trim();
  if (!ID.test(id)) return bad<null>();
  if (!text || text.length > 2000) return bad<null>("text", "admin.desk.writeSomething");
  return guarded("support.manage", async () => {
    await inboxReply(id, text);
    return null;
  });
}

/** Closes or reopens a thread, or switches who answers it (staff or the assistant). */
export async function inboxStepAction(id: string, step: "close" | "reopen" | "takeover" | "resume"): Promise<ActionResult<null>> {
  if (!ID.test(id) || !["close", "reopen", "takeover", "resume"].includes(step)) return bad<null>();
  return guarded("support.manage", async () => {
    await inboxStep(id, step);
    return null;
  });
}

/** A held message: release it (it was fine) or remove it (spam; the sender gets a strike). */
export async function heldAction(id: string, decision: "release" | "remove"): Promise<ActionResult<null>> {
  if (!ID.test(id) || (decision !== "release" && decision !== "remove")) return bad<null>();
  return guarded("support.manage", async () => {
    await decideHeld(id, decision);
    return null;
  });
}

/** Lets a muted member write again; their strikes go back to 0. */
export async function unmuteAction(userId: string): Promise<ActionResult<null>> {
  if (!ID.test(userId)) return bad<null>();
  return guarded("support.manage", async () => {
    await unmuteMember(userId);
    return null;
  });
}

// ───────────────────────── web Sprint 10: guard rules and blocked senders ─────────────────────────

/** Phrases typed one per line (or separated by commas) → a clean list without repeats. */
function phrases(text: string | undefined): string[] {
  return [...new Set((text ?? "").split(/[\n,]/).map((p) => p.trim()).filter(Boolean))];
}

/** Adds a keyword rule (any of the phrases) or a pattern rule (a regular expression). */
export async function addRuleAction(values: Record<string, string>): Promise<ActionResult<null>> {
  const kind = values.kind === "pattern" ? "pattern" : "keyword";
  const input: GuardRuleInput = {
    code: (values.code ?? "").trim().toLowerCase(),
    name: (values.name ?? "").trim(),
    kind,
    action: values.action === "mask" ? "mask" : "block",
    ...(kind === "keyword" ? { keywords: phrases(values.keywords) } : { pattern: (values.pattern ?? "").trim() }),
  };
  if (!/^[a-z0-9_]{2,40}$/.test(input.code ?? "")) return bad<null>("code");
  return guarded("support.manage", async () => {
    await saveGuardRule(input);
    return null;
  });
}

/**
 * Changes a rule. Built-in rules keep their detection: only the name, on/off, block or mask, and (for the
 * "moving the chat off Stayverz" rule) extra phrases can change; the API ignores the rest.
 */
export async function editRuleAction(id: string, builtIn: boolean, kind: string, values: Record<string, string>): Promise<ActionResult<null>> {
  if (!ID.test(id)) return bad<null>();
  const input: GuardRuleInput = {
    name: (values.name ?? "").trim() || undefined,
    action: values.action === "mask" ? "mask" : "block",
    active: values.active !== "off",
  };
  if (kind === "keyword" || (builtIn && kind === "off_platform")) input.keywords = phrases(values.keywords);
  if (!builtIn && kind === "pattern" && values.pattern?.trim()) input.pattern = values.pattern.trim();
  return guarded("support.manage", async () => {
    await saveGuardRule(input, id);
    return null;
  });
}

/** Switches a rule on or off. */
export async function ruleOnOffAction(id: string, active: boolean): Promise<ActionResult<null>> {
  if (!ID.test(id)) return bad<null>();
  return guarded("support.manage", async () => {
    await saveGuardRule({ active }, id);
    return null;
  });
}

/** Deletes a custom rule (built-in rules can only be switched off). */
export async function deleteRuleAction(id: string): Promise<ActionResult<null>> {
  if (!ID.test(id)) return bad<null>();
  return guarded("support.manage", async () => {
    await deleteGuardRule(id);
    return null;
  });
}

/** Tries a text against the rules in force and the spam score; nothing is stored or sent. */
export async function testGuardAction(text: string): Promise<ActionResult<GuardTestResult>> {
  const value = text.trim();
  if (!value || value.length > 4000) return bad<GuardTestResult>("text", "admin.desk.writeSomething");
  return guarded("support.manage", () => testGuard(value));
}

/** "" (permanent) or whole hours from 1 to a year. */
function hoursOf(value: string | undefined): number | undefined | null {
  const text = (value ?? "").trim();
  if (!text) return undefined;
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 24 * 365 ? n : null;
}

/** Blocks a member (by id), a phone, an email or a web visitor from every chat window. */
export async function blockAction(values: Record<string, string>): Promise<ActionResult<null>> {
  const kind = values.kind ?? "";
  const value = (values.value ?? "").trim();
  const hours = hoursOf(values.hours);
  if (!["user", "phone", "email", "visitor"].includes(kind)) return bad<null>("kind");
  if (value.length < 3 || value.length > 200 || (kind === "user" && !ID.test(value))) return bad<null>("value");
  if (hours === null) return bad<null>("hours");
  return guarded("support.manage", async () => {
    await blockSender({ kind, value, reason: values.reason?.trim() || undefined, hours });
    return null;
  });
}

/** Blocks one member from every chat window (from the Muted and warned tab). */
export async function blockMemberAction(userId: string, values: Record<string, string>): Promise<ActionResult<null>> {
  return blockAction({ ...values, kind: "user", value: userId });
}

/** Lets a blocked sender write again. */
export async function unblockAction(id: string): Promise<ActionResult<null>> {
  if (!ID.test(id)) return bad<null>();
  return guarded("support.manage", async () => {
    await unblockSender(id);
    return null;
  });
}
