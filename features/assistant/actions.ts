"use server";

import { userMessageFor } from "@/lib/api/errors";
import { getRequestI18n } from "@/lib/i18n/server";
import type { ActionResult } from "@/lib/api/types";
import { requireRole } from "@/lib/auth/session";
import { askAssistant } from "@/lib/api/ai";
import type { AssistantReply } from "@/types/assistant";

const MAX_MESSAGE_LENGTH = 1000;

export async function askAssistantAction(message: string): Promise<ActionResult<AssistantReply>> {
  await requireRole("host");
  const text = typeof message === "string" ? message.trim() : "";
  const { t } = await getRequestI18n();
  if (!text) return { ok: false, message: t("assistant.typeFirst") };
  if (text.length > MAX_MESSAGE_LENGTH) return { ok: false, message: t("assistant.tooLong") };
  try {
    return { ok: true, data: await askAssistant(text) };
  } catch (error) {
    return { ok: false, message: userMessageFor(error, t) };
  }
}
