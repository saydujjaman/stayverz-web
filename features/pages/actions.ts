"use server";

import { userMessageFor } from "@/lib/api/errors";
import { getRequestI18n } from "@/lib/i18n/server";
import type { ActionResult } from "@/lib/api/types";
import { requireRole } from "@/lib/auth/session";
import { submitHostForm } from "@/lib/api/screen";
import type { FormOutcome } from "@/types/page";

const MAX_VALUE_LENGTH = 4000;
const MAX_FIELDS = 80;
const ID_PATTERN = /^[a-z0-9][a-z0-9._:-]{0,120}$/i;

function readValues(entries: unknown): Record<string, string | string[]> | null {
  if (typeof entries !== "object" || entries === null || Array.isArray(entries)) return null;
  const result: Record<string, string | string[]> = {};
  const pairs = Object.entries(entries);
  if (pairs.length > MAX_FIELDS) return null;
  for (const [key, value] of pairs) {
    if (!ID_PATTERN.test(key)) return null;
    if (typeof value === "string") {
      if (value.length > MAX_VALUE_LENGTH) return null;
      result[key] = value;
    } else if (Array.isArray(value) && value.every((item) => typeof item === "string" && item.length <= MAX_VALUE_LENGTH)) {
      result[key] = value.filter((item): item is string => typeof item === "string");
    } else {
      return null;
    }
  }
  return result;
}

/** Sends a host form to the backend. The backend validates and decides what happens. */
export async function submitPageFormAction(
  formId: string,
  intent: string,
  entries: Record<string, string | string[]>,
): Promise<ActionResult<FormOutcome>> {
  await requireRole("host");
  const values = readValues(entries);
  const { t } = await getRequestI18n();
  if (typeof formId !== "string" || !ID_PATTERN.test(formId) || typeof intent !== "string" || !ID_PATTERN.test(intent) || !values) {
    return { ok: false, message: t("forms.invalid") };
  }
  try {
    return { ok: true, data: await submitHostForm({ formId, intent, values }) };
  } catch (error) {
    return { ok: false, message: userMessageFor(error, t) };
  }
}
