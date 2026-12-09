"use server";

import { userMessageFor } from "@/lib/api/errors";
import { getRequestI18n } from "@/lib/i18n/server";
import type { ActionResult } from "@/lib/api/types";
import { requireRole } from "@/lib/auth/session";
import { sendMessage } from "@/lib/api/message";
import type { ChatMessage } from "@/types/messages";

export async function sendMessageAction(threadId: string, text: string): Promise<ActionResult<ChatMessage>> {
  await requireRole("host");
  const message = typeof text === "string" ? text.trim() : "";
  const { t } = await getRequestI18n();
  if (typeof threadId !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(threadId)) return { ok: false, message: t("messages.chooseConversation") };
  if (!message) return { ok: false, message: t("messages.writeFirst") };
  if (message.length > 2000) return { ok: false, message: t("messages.tooLong") };
  try {
    return { ok: true, data: await sendMessage(threadId, message) };
  } catch (error) {
    return { ok: false, message: userMessageFor(error, t) };
  }
}
