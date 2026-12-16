"use server";

/*
 * File: features/admin/assist-actions.ts — server actions for the AI icon on text fields and the blog writer (web Sprint 14).
 *
 * Why: the browser never calls the AI itself. The AI icon (components/admin/ai-assist.tsx) and the blog editor's
 * "Write with AI" call these actions, which check the staff session, validate the input and call the Stayverz API
 * (services/stayverz/assist.ts). The API checks again, applies the admin AI switch and the daily limit, and records
 * usage. With sample data (the "assist" area off in config/live-areas.ts) the icon does not show.
 *
 * Actions → API:
 *   assistConfigAction()            GET  /v1/assist/config?portal=admin
 *   rewriteAction(input)            POST /v1/assist/rewrite
 *   writeAction(input)              POST /v1/assist/write
 *   blogDraftAction(input)          POST /v1/admin/assist/blog-draft   (needs blog.create; API: content.manage)
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import type { AdminPermission } from "@/config/admin-permissions";
import { requirePermission, requireStaff } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { isLive } from "@/services";
import { AI_FIELDS, assistConfig, blogDraft, LENGTHS, rewriteText, TONES, writeText, type AiField, type AssistConfig, type BlogDraft, type Length, type Tone } from "@/services/stayverz/assist";

/** Runs `work` for signed-in staff (and the permission, when given); API errors become the message shown. */
async function guarded<T>(work: () => Promise<T>, permission?: AdminPermission): Promise<ActionResult<T>> {
  try {
    if (permission) await requirePermission(permission);
    else await requireStaff();
    return { ok: true, data: await work() };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function bad<T>(field: string): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  const message = t("admin.validation.badRequest");
  return { ok: false, message, fieldErrors: { [field]: message } };
}

const pick = <T extends string>(options: readonly T[], value: unknown, fallback: T): T => (options.includes(value as T) ? (value as T) : fallback);
const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;

/** Whether the AI icon shows (off with sample data, when admin switched it off, or with no AI provider). */
export async function assistConfigAction(): Promise<ActionResult<AssistConfig>> {
  if (!isLive("assist")) return { ok: true, data: { enabled: false, defaultLanguage: "en", languages: [] } };
  return guarded(assistConfig);
}

/** The field's text, rewritten in a tone and language (a preview; nothing is saved). */
export async function rewriteAction(input: { text: string; language: string; tone: string; field: string }): Promise<ActionResult<string>> {
  const text = (input.text ?? "").trim();
  if (!text || text.length > 4000) return bad("text");
  if (!LANG.test(input.language)) return bad("language");
  return guarded(() => rewriteText({ text, language: input.language, tone: pick<Tone>(TONES, input.tone, "as_is"), field: pick<AiField>(AI_FIELDS, input.field, "other") }));
}

/** The field's text, written from an instruction (and the text already there). */
export async function writeAction(input: { instruction: string; current: string; language: string; tone: string; field: string; length: string }): Promise<ActionResult<string>> {
  const instruction = (input.instruction ?? "").trim();
  if (instruction.length < 3 || instruction.length > 1000) return bad("instruction");
  if (!LANG.test(input.language)) return bad("language");
  return guarded(() =>
    writeText({
      instruction,
      current: (input.current ?? "").slice(0, 4000),
      language: input.language,
      tone: pick<Tone>(TONES, input.tone, "as_is"),
      field: pick<AiField>(AI_FIELDS, input.field, "other"),
      length: pick<Length>(LENGTHS, input.length, "medium"),
    }),
  );
}

/** A blog post drafted from its title; the editor fills itself and staff review before saving. */
export async function blogDraftAction(input: { title: string; language: string; length: string; audience: string; keywords: string[]; notes: string }): Promise<ActionResult<BlogDraft>> {
  const title = (input.title ?? "").trim();
  if (title.length < 5 || title.length > 140) return bad("title");
  const keywords = (input.keywords ?? []).map((k) => k.trim()).filter((k) => k && k.length <= 40).slice(0, 8);
  return guarded(
    () =>
      blogDraft({
        title,
        language: input.language === "bn" ? "bn" : "en",
        length: pick<Length>(LENGTHS, input.length, "medium"),
        audience: input.audience?.trim().slice(0, 200) || undefined,
        keywords: keywords.length ? keywords : undefined,
        notes: input.notes?.trim().slice(0, 1000) || undefined,
      }),
    "blog.create",
  );
}
