"use server";

import type { AdminPermission } from "@/config/admin-permissions";
import { hasPermission } from "@/config/admin-permissions";
import { serverEnv } from "@/config/env";
import { adminApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import type { AuditEntry, ChatAttachment, ChatFilter, ChatInboxItem, ConversationAccess, ConversationMessage, ConversationSummary, MutationContext } from "@/types/admin";

/*
 * Chat console. Reading message text needs chat.private and every open is logged.
 * Support writes only while intervention is on, always as "Stayverz Support",
 * never as the host or guest. Moderation still needs support.manage and a reason.
 */

const ID = /^[a-z0-9_.:-]{1,80}$/i;
const FILTERS: ChatFilter[] = ["all", "unread", "host", "guest", "provider", "flagged", "suspended"];

async function failed<T>(error: unknown): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  if (isApiError(error) && error.message.startsWith("Turn on intervention")) return { ok: false, message: t("admin.chat.needIntervention") };
  if (isApiError(error) && error.message === "Messaging is suspended.") return { ok: false, message: t("admin.chat.suspendedNotice") };
  return { ok: false, message: userMessageFor(error, t) };
}

async function bad<T>(key: "admin.validation.badRequest" | "admin.validation.reasonRequired" = "admin.validation.badRequest"): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t(key) };
}

/** Runs `work` after the permission check; `reason` (when given) must be at least 5 characters. */
async function act<T>(permission: AdminPermission, reason: string | null, work: (ctx: MutationContext) => Promise<T>, required = reason !== null): Promise<ActionResult<T>> {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (required && text.length < 5) return bad("admin.validation.reasonRequired");
  try {
    const staff = await requirePermission(permission);
    return { ok: true, data: await work(contextFor(staff, text || "Chat console")) };
  } catch (error) {
    return failed(error);
  }
}

export async function loadInboxAction(q: string, filter: string): Promise<ActionResult<ChatInboxItem[]>> {
  const chosen = FILTERS.find((item) => item === filter) ?? "all";
  try {
    const staff = await requirePermission("support.view");
    const items = await adminApi().support.inbox({ q: typeof q === "string" ? q.slice(0, 80) : "", filter: chosen, withPreview: hasPermission(staff.permissions, "chat.private") });
    return { ok: true, data: items };
  } catch (error) {
    return failed(error);
  }
}

/** Opens the messages and marks the conversation read. Every open is still logged; chat.private is the gate, no extra step. */
export async function openChatAction(id: string): Promise<ActionResult<ConversationAccess>> {
  if (!ID.test(id)) return bad();
  return act("chat.private", "Conversation opened", async (ctx) => {
    const access = await adminApi().support.openConversation(id, ctx);
    await adminApi().support.markConversationRead(id);
    return access;
  });
}

export async function pollChatAction(id: string, since: string): Promise<ActionResult<{ conversation: ConversationSummary; messages: ConversationMessage[] }>> {
  if (!ID.test(id) || typeof since !== "string" || Number.isNaN(Date.parse(since))) return bad();
  return act("chat.private", null, async () => {
    const updates = await adminApi().support.conversationUpdates(id, since);
    if (updates.messages.length) await adminApi().support.markConversationRead(id);
    return updates;
  });
}

export async function setInterventionAction(id: string, on: boolean): Promise<ActionResult<ConversationSummary>> {
  if (!ID.test(id) || typeof on !== "boolean") return bad();
  return act("chat.private", on ? "Intervention turned on" : "Intervention turned off", (ctx) => adminApi().support.setIntervention(id, on, ctx));
}

export async function sendSupportMessageAction(id: string, body: string, files: { name: string; size: number; image: boolean }[], reason = ""): Promise<ActionResult<ConversationMessage>> {
  const text = typeof body === "string" ? body.trim().slice(0, 4000) : "";
  const list = Array.isArray(files) ? files.slice(0, 5) : [];
  const attachments: ChatAttachment[] = [];
  for (const file of list) {
    if (typeof file !== "object" || file === null || typeof file.name !== "string" || typeof file.size !== "number" || file.size < 0 || file.size > 10_000_000) return bad();
    attachments.push({ name: file.name.slice(0, 120), kind: file.image === true ? "image" : "file", url: null, size: Math.round(file.size) });
  }
  if (!ID.test(id) || (!text && attachments.length === 0)) return bad();
  return act("chat.private", typeof reason === "string" ? reason : "", (ctx) => adminApi().support.sendSupportMessage(id, text, attachments, ctx), false);
}

export async function addChatNoteAction(id: string, body: string, reason = ""): Promise<ActionResult<ConversationMessage>> {
  const text = typeof body === "string" ? body.trim().slice(0, 4000) : "";
  if (!ID.test(id) || !text) return bad();
  return act("chat.private", typeof reason === "string" ? reason : "", (ctx) => adminApi().support.addConversationNote(id, text, ctx), false);
}

export async function setMessagingAction(id: string, suspended: boolean, reason: string): Promise<ActionResult<ConversationSummary>> {
  if (!ID.test(id) || typeof suspended !== "boolean") return bad();
  return act("support.manage", reason, (ctx) => adminApi().support.setMessaging(id, suspended, ctx));
}

export async function resolveReportAction(id: string, reason: string): Promise<ActionResult<ConversationSummary>> {
  if (!ID.test(id)) return bad();
  return act("support.manage", reason, (ctx) => adminApi().support.resolveReport(id, ctx));
}

export async function chatHistoryAction(id: string): Promise<ActionResult<AuditEntry[]>> {
  if (!ID.test(id)) return bad();
  return act("support.view", null, () => adminApi().support.conversationHistory(id));
}

/** Mock mode only: a participant "writes" a message, so the realtime updates can be seen. */
export async function simulateIncomingAction(id: string): Promise<ActionResult<null>> {
  if (serverEnv.dataSource !== "mock" || !ID.test(id)) return bad();
  return act("support.view", null, async () => {
    const { simulateChatMessage } = await import("@/services/mock/admin");
    simulateChatMessage(id);
    return null;
  });
}
