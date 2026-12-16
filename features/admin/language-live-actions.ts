"use server";

/*
 * File: features/admin/language-live-actions.ts — Languages page actions on the Stayverz API (web Sprint 11).
 *
 * Why: translators fix texts one at a time (or put the English text back), and staff add a language, switch it on
 * or off, change its names, direction or order, make it the default, or remove it. Each action checks the console
 * permission languages.manage, validates its input, and calls the API (which checks languages.manage again and
 * audits). The dialog or button refreshes the page afterwards.
 *
 * Actions → API:
 *   saveTextAction(lang, ns, key, { value })   PUT    /v1/admin/i18n/:lang  { namespace, texts: { key: value } }
 *   removeTextAction(lang, ns, key)            DELETE /v1/admin/i18n/:lang/:namespace/:key
 *   addLanguageAction(values)                  POST   /v1/admin/languages
 *   editLanguageAction(code, values)           PATCH  /v1/admin/languages/:code  { name, nativeName, direction, sort }
 *   languageOnOffAction(code, active)          PATCH  /v1/admin/languages/:code  { active }
 *   makeDefaultLanguageAction(code)            PATCH  /v1/admin/languages/:code  { isDefault: true }
 *   removeLanguageAction(code)                 DELETE /v1/admin/languages/:code
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { addLanguage, removeLanguage, removeText, saveTexts, updateLanguage, type LanguageInput } from "@/services/stayverz/languages";

/** Same shapes the API accepts: en, bn, pt-BR; namespaces app, errors; keys like nav.home. */
const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const NAMESPACE = /^[a-z][a-z0-9_]{1,39}$/;
const KEY = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,199}$/;

/** Runs `work` for staff with languages.manage; API errors become the message shown in the dialog. */
async function guarded(work: () => Promise<void>): Promise<ActionResult<null>> {
  try {
    await requirePermission("languages.manage");
    await work();
    return { ok: true, data: null };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function bad(field?: string): Promise<ActionResult<null>> {
  const { t } = await getRequestI18n();
  const message = t("admin.validation.badRequest");
  return field ? { ok: false, message, fieldErrors: { [field]: message } } : { ok: false, message };
}

/** Saves one text (1–5000 characters). */
export async function saveTextAction(lang: string, namespace: string, key: string, values: Record<string, string>): Promise<ActionResult<null>> {
  const value = values.value ?? "";
  if (!LANG.test(lang) || !NAMESPACE.test(namespace) || !KEY.test(key)) return bad();
  if (!value.trim() || value.length > 5000) return bad("value");
  return guarded(() => saveTexts(lang, namespace, { [key]: value }));
}

/** Removes one text so the app shows the English text again. */
export async function removeTextAction(lang: string, namespace: string, key: string): Promise<ActionResult<null>> {
  if (!LANG.test(lang) || !NAMESPACE.test(namespace) || !KEY.test(key)) return bad();
  return guarded(() => removeText(lang, namespace, key));
}

/** Order on the language menu: 0–1000, or left empty. */
function sortOf(value: string | undefined): number | undefined | null {
  const text = (value ?? "").trim();
  if (!text) return undefined;
  const n = Number(text);
  return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : null;
}

/** Adds a language, switched off until its texts are ready (unless "on" is chosen). */
export async function addLanguageAction(values: Record<string, string>): Promise<ActionResult<null>> {
  const code = (values.code ?? "").trim();
  const sort = sortOf(values.sort);
  if (!LANG.test(code)) return bad("code");
  if (sort === null) return bad("sort");
  const input: LanguageInput = {
    code,
    name: (values.name ?? "").trim(),
    nativeName: (values.nativeName ?? "").trim(),
    direction: values.direction === "rtl" ? "rtl" : "ltr",
    active: values.active === "on",
    sort,
  };
  return guarded(() => addLanguage(input));
}

/** Changes a language's names, direction or order. */
export async function editLanguageAction(code: string, values: Record<string, string>): Promise<ActionResult<null>> {
  const sort = sortOf(values.sort);
  if (!LANG.test(code)) return bad();
  if (sort === null) return bad("sort");
  return guarded(() =>
    updateLanguage(code, {
      name: values.name?.trim() || undefined,
      nativeName: values.nativeName?.trim() || undefined,
      direction: values.direction === "rtl" ? "rtl" : "ltr",
      sort,
    }),
  );
}

/** Switches a language on (members can choose it) or off. */
export async function languageOnOffAction(code: string, active: boolean): Promise<ActionResult<null>> {
  if (!LANG.test(code)) return bad();
  return guarded(() => updateLanguage(code, { active }));
}

/** Makes a language the default: new visitors get it, and its texts are the fallback. */
export async function makeDefaultLanguageAction(code: string): Promise<ActionResult<null>> {
  if (!LANG.test(code)) return bad();
  return guarded(() => updateLanguage(code, { isDefault: true }));
}

/** Removes a language and its texts (English and the default language cannot be removed). */
export async function removeLanguageAction(code: string): Promise<ActionResult<null>> {
  if (!LANG.test(code)) return bad();
  return guarded(() => removeLanguage(code));
}
