"use server";

/*
 * File: features/admin/settings-live-actions.ts — changing platform settings on the Stayverz API (web Sprint 7).
 *
 * Why: the live Settings screens edit a setting's platform value, add or change a value for one category, host or
 * listing, and remove such a value again. The dialogs send text; these actions turn it into the API's units
 * (features/admin/setting-values.ts), check the console permission and call the API, which validates the value
 * against the setting's own rules, refuses scopes the setting does not allow, and audits every change.
 *
 * Actions → API:
 *   saveSettingAction(key, type, limits, scopeType, scopeId, { value })   PUT /v1/admin/settings/:key
 *   saveOverrideAction(key, type, limits, { scopeType, scopeId, value })  PUT /v1/admin/settings/:key (a narrower scope)
 *   clearSettingAction(key, scopeType, scopeId)                           DELETE /v1/admin/settings/:key
 * Permission: settings.manage (API: settings.write; security settings need a super admin).
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { clearSetting, saveSetting, type SettingScope, type SettingType } from "@/services/stayverz/settings";
import { fromInput, type SettingLimits } from "./setting-values";

const KEY = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SCOPES: readonly SettingScope[] = ["global", "category", "host", "listing"];

async function guarded(work: () => Promise<void>): Promise<ActionResult<null>> {
  try {
    await requirePermission("settings.manage");
    await work();
    return { ok: true, data: null };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function badRequest(): Promise<ActionResult<null>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.badRequest") };
}

/** The form text as the API value, or the dialog's field error. */
async function parse(type: SettingType, limits: SettingLimits, raw: string): Promise<{ value: unknown } | ActionResult<null>> {
  const parsed = fromInput(type, raw, limits);
  if (parsed.ok) return { value: parsed.value };
  const { t } = await getRequestI18n();
  const message = t(`admin.platformSettings.problem.${parsed.problem}` as MessageKey, { limit: String(parsed.limit ?? "") });
  return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { value: message } };
}

/** Sets the value at one scope (the platform: scopeType "global", scopeId null). */
export async function saveSettingAction(key: string, type: SettingType, limits: SettingLimits, scopeType: SettingScope, scopeId: string | null, values: Record<string, string>): Promise<ActionResult<null>> {
  if (!KEY.test(key) || !SCOPES.includes(scopeType) || (scopeId !== null && !UUID.test(scopeId))) return badRequest();
  const parsed = await parse(type, limits, values.value ?? "");
  if (!("value" in parsed)) return parsed;
  return guarded(() => saveSetting(key, scopeType, scopeId, parsed.value));
}

/** A value for one category, host or listing (picked in the dialog). */
export async function saveOverrideAction(key: string, type: SettingType, limits: SettingLimits, values: Record<string, string>): Promise<ActionResult<null>> {
  const scopeType = (values.scopeType ?? "") as SettingScope;
  const scopeId = (values.scopeId ?? "").trim();
  if (!KEY.test(key) || !SCOPES.includes(scopeType) || scopeType === "global") return badRequest();
  if (!UUID.test(scopeId)) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { scopeId: t("admin.platformSettings.scopeIdRule") } };
  }
  const parsed = await parse(type, limits, values.value ?? "");
  if (!("value" in parsed)) return parsed;
  return guarded(() => saveSetting(key, scopeType, scopeId, parsed.value));
}

/** Removes the value at one scope, so the wider value (or the default) applies again. */
export async function clearSettingAction(key: string, scopeType: SettingScope, scopeId: string | null): Promise<ActionResult<null>> {
  if (!KEY.test(key) || !SCOPES.includes(scopeType) || (scopeId !== null && !UUID.test(scopeId))) return badRequest();
  return guarded(() => clearSetting(key, scopeType, scopeId));
}
