"use server";

/*
 * File: features/admin/ai-live-actions.ts — AI assistants page actions on the Stayverz API (web Sprint 13).
 *
 * Why: staff set up Stayverz's three assistants (stayverz, staff, help): add, change, switch or delete intents and
 * FAQs; teach them from typed text or uploaded files; remove documents; approve, reject or add example
 * conversations (stayverz); and try an assistant. Each action checks the console permission ai.manage, validates
 * its input, and calls the API (which checks ai.manage again and audits). Dialogs and buttons refresh the page.
 *
 * Actions → API (prefix per assistant: /v1/admin/ai, /v1/admin/ai/staff, /v1/admin/ai/help):
 *   saveIntentAction(assistant, id|null, values)   POST {prefix}/intents | PATCH {prefix}/intents/:id
 *   intentOnOffAction(assistant, row, active)      PATCH {prefix}/intents/:id { …, active }
 *   deleteIntentAction(assistant, id)              DELETE {prefix}/intents/:id
 *   saveFaqAction(assistant, id|null, values)      POST {prefix}/faqs | PATCH {prefix}/faqs/:id
 *   deleteFaqAction(assistant, id)                 DELETE {prefix}/faqs/:id
 *   addDocumentAction(assistant, values)           POST {prefix}/documents { title, text }
 *   uploadDocumentsAction(assistant, formData)     POST /v1/admin/ai-desk/:assistant/documents/upload
 *   deleteDocumentAction(assistant, id)            DELETE {prefix}/documents/:id
 *   addExampleAction(values)                       POST /v1/admin/ai/examples
 *   exampleAction(id, decision)                    POST /v1/admin/ai/examples/:id/approve|reject, DELETE …/:id
 *   tryAssistantAction(assistant, text, history)   POST /v1/admin/ai-desk/:assistant/try
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import {
  addAiDocument,
  addAiExample,
  decideAiExample,
  deleteAiDocument,
  deleteAiFaq,
  deleteAiIntent,
  isAssistant,
  saveAiFaq,
  saveAiIntent,
  tryAssistant,
  uploadAiDocuments,
  type IntentInput,
  type IntentRow,
  type TryAnswer,
} from "@/services/stayverz/ai";

const ID = /^[0-9a-f-]{36}$/i;

/** Runs `work` for staff with ai.manage; API errors become the message shown in the dialog. */
async function guarded<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission("ai.manage");
    return { ok: true, data: await work() };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function bad<T>(field?: string): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  const message = t("admin.validation.badRequest");
  return field ? { ok: false, message, fieldErrors: { [field]: message } } : { ok: false, message };
}

/** Lines (or commas) → a clean list without repeats. */
const lines = (text: string | undefined) => [...new Set((text ?? "").split(/\n/).map((l) => l.trim()).filter(Boolean))];

/** Adds an intent (id null) or changes one: the phrases that trigger it and the answer (English, optional Bangla). */
export async function saveIntentAction(assistant: string, id: string | null, values: Record<string, string>): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || (id !== null && !ID.test(id))) return bad();
  const input: IntentInput = {
    code: (values.code ?? "").trim().toLowerCase(),
    name: (values.name ?? "").trim(),
    examples: lines(values.examples),
    response: (values.response ?? "").trim(),
    ...(values.responseBn?.trim() ? { responseBn: values.responseBn.trim() } : {}),
    action: values.action === "handover" ? "handover" : "reply",
    active: values.active !== "off",
  };
  if (!/^[a-z0-9_]{2,40}$/.test(input.code)) return bad("code");
  if (!input.examples.length) return bad("examples");
  return guarded(async () => {
    await saveAiIntent(assistant, input, id ?? undefined);
    return null;
  });
}

/** Switches an intent on or off (the API takes the whole intent, so the row is sent back with the new state). */
export async function intentOnOffAction(assistant: string, row: IntentRow, active: boolean): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || !ID.test(row.id)) return bad();
  return guarded(async () => {
    await saveAiIntent(assistant, { code: row.code, name: row.name, examples: row.examples, response: row.response, ...(row.responseBn ? { responseBn: row.responseBn } : {}), action: row.action === "handover" ? "handover" : "reply", active }, row.id);
    return null;
  });
}

export async function deleteIntentAction(assistant: string, id: string): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || !ID.test(id)) return bad();
  return guarded(async () => {
    await deleteAiIntent(assistant, id);
    return null;
  });
}

/** Adds a question and answer (id null) or changes one. */
export async function saveFaqAction(assistant: string, id: string | null, values: Record<string, string>): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || (id !== null && !ID.test(id))) return bad();
  const question = (values.question ?? "").trim();
  const answer = (values.answer ?? "").trim();
  if (question.length < 3) return bad("question");
  if (answer.length < 2) return bad("answer");
  return guarded(async () => {
    await saveAiFaq(assistant, { question, answer, active: values.active !== "off" }, id ?? undefined);
    return null;
  });
}

export async function deleteFaqAction(assistant: string, id: string): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || !ID.test(id)) return bad();
  return guarded(async () => {
    await deleteAiFaq(assistant, id);
    return null;
  });
}

/** Teaches the assistant from typed or pasted text (a policy, a manual, an area guide). */
export async function addDocumentAction(assistant: string, values: Record<string, string>): Promise<ActionResult<null>> {
  const title = (values.title ?? "").trim();
  const text = (values.text ?? "").trim();
  if (!isAssistant(assistant)) return bad();
  if (title.length < 2) return bad("title");
  if (text.length < 20) return bad("text");
  return guarded(async () => {
    await addAiDocument(assistant, title, text);
    return null;
  });
}

/** Teaches the assistant from files (the browser sends them as "files"); returns how many were added. */
export async function uploadDocumentsAction(assistant: string, form: FormData): Promise<ActionResult<number>> {
  if (!isAssistant(assistant)) return bad();
  const files = form.getAll("files").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0);
  if (!files.length || files.length > 5 || files.some((f) => f.size > 10 * 1024 * 1024)) return bad("files");
  const out = new FormData();
  for (const f of files) out.append("files", f, f.name);
  const title = form.get("title");
  if (typeof title === "string" && title.trim() && files.length === 1) out.append("title", title.trim());
  return guarded(() => uploadAiDocuments(assistant, out));
}

export async function deleteDocumentAction(assistant: string, id: string): Promise<ActionResult<null>> {
  if (!isAssistant(assistant) || !ID.test(id)) return bad();
  return guarded(async () => {
    await deleteAiDocument(assistant, id);
    return null;
  });
}

/** An approved example conversation for the Stayverz assistant, written by staff. */
export async function addExampleAction(values: Record<string, string>): Promise<ActionResult<null>> {
  const question = (values.question ?? "").trim();
  const answer = (values.answer ?? "").trim();
  if (question.length < 3) return bad("question");
  if (answer.length < 2) return bad("answer");
  return guarded(async () => {
    await addAiExample(question, answer);
    return null;
  });
}

export async function exampleAction(id: string, decision: "approve" | "reject" | "remove"): Promise<ActionResult<null>> {
  if (!ID.test(id) || !["approve", "reject", "remove"].includes(decision)) return bad();
  return guarded(async () => {
    await decideAiExample(id, decision);
    return null;
  });
}

/** What the assistant would answer; nothing is sent to anyone. */
export async function tryAssistantAction(assistant: string, text: string, history: { role: "user" | "assistant"; content: string }[]): Promise<ActionResult<TryAnswer>> {
  const value = text.trim();
  if (!isAssistant(assistant) || !value || value.length > 2000) return bad("text");
  const clean = history.slice(-20).filter((h) => (h.role === "user" || h.role === "assistant") && typeof h.content === "string").map((h) => ({ role: h.role, content: h.content.slice(0, 4000) }));
  return guarded(() => tryAssistant(assistant, value, clean));
}
