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
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { decideHeld, inboxReply, inboxStep, openChat, postToChat, unmuteMember, type ChatView } from "@/services/stayverz/chat";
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
