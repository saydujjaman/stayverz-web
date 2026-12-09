"use server";

import type { ActionResult } from "@/lib/api/types";
import { userMessageFor } from "@/lib/api/errors";
import { getRequestI18n } from "@/lib/i18n/server";
import { requireRole } from "@/lib/auth/session";
import { markAllNotificationsRead as markAllRead } from "@/lib/api/notification";

export async function markAllNotificationsRead(): Promise<ActionResult<null>> {
  await requireRole("host");
  try {
    await markAllRead();
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, message: userMessageFor(error, (await getRequestI18n()).t) };
  }
}
