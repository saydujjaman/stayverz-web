"use server";

/*
 * File: features/admin/support-live-actions.ts — working a support case on the Stayverz API (web Sprint 8).
 *
 * Why: the live case page answers the member (typed, or a saved reply in English or Bangla), keeps internal notes,
 * takes or hands over the case and changes its status or priority. Each dialog sends its values here; these check
 * the console permission and call the API, which checks inbox.reply, the case's status rules (a closed case stays
 * closed) and records every action in the audit log. The first answer stops the case's first-answer clock.
 *
 * Actions → API:
 *   replyCaseAction(id, { body, savedReplyId, lang })   POST  /v1/admin/support/cases/:id/reply
 *   noteCaseAction(id, { body })                       POST  /v1/admin/support/cases/:id/notes
 *   assignCaseAction(id, { staffId })                  POST  /v1/admin/support/cases/:id/assign   ("" = nobody)
 *   takeCaseAction(id, staffId)                        POST  /v1/admin/support/cases/:id/assign   (to me)
 *   statusCaseAction(id, { status, priority })         PATCH /v1/admin/support/cases/:id
 * Permission: support.manage (API: inbox.reply).
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { assignCase, noteOnCase, replyToCase, setCaseStatus } from "@/services/stayverz/support";

type Values = Record<string, string>;
const ID = /^[0-9a-f-]{36}$/i;

async function guarded(work: () => Promise<void>): Promise<ActionResult<null>> {
  try {
    await requirePermission("support.manage");
    await work();
    return { ok: true, data: null };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function problem(field: string, key: "admin.validation.badRequest" | "admin.desk.writeSomething"): Promise<ActionResult<null>> {
  const { t } = await getRequestI18n();
  return field ? { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { [field]: t(key) } } : { ok: false, message: t(key) };
}

export async function replyCaseAction(id: string, values: Values): Promise<ActionResult<null>> {
  if (!ID.test(id)) return problem("", "admin.validation.badRequest");
  const body = (values.body ?? "").trim();
  const savedReplyId = (values.savedReplyId ?? "").trim();
  if (!body && !savedReplyId) return problem("body", "admin.desk.writeSomething");
  if (savedReplyId && !ID.test(savedReplyId)) return problem("", "admin.validation.badRequest");
  const lang = values.lang === "bn" ? "bn" : "en";
  return guarded(() => replyToCase(id, { ...(body ? { body } : {}), ...(savedReplyId ? { savedReplyId, lang } : {}) }));
}

export async function noteCaseAction(id: string, values: Values): Promise<ActionResult<null>> {
  const body = (values.body ?? "").trim();
  if (!ID.test(id)) return problem("", "admin.validation.badRequest");
  if (!body) return problem("body", "admin.desk.writeSomething");
  return guarded(() => noteOnCase(id, body));
}

export async function assignCaseAction(id: string, values: Values): Promise<ActionResult<null>> {
  const staffId = (values.staffId ?? "").trim();
  if (!ID.test(id) || (staffId && !ID.test(staffId))) return problem("", "admin.validation.badRequest");
  return guarded(() => assignCase(id, staffId || null));
}

/** "Take it": assign the case to the signed-in staff member (their id is bound by the page). */
export async function takeCaseAction(id: string, staffId: string): Promise<ActionResult<null>> {
  if (!ID.test(id) || !ID.test(staffId)) return problem("", "admin.validation.badRequest");
  return guarded(() => assignCase(id, staffId));
}

export async function statusCaseAction(id: string, values: Values): Promise<ActionResult<null>> {
  const status = values.status ?? "";
  const priority = values.priority ?? "";
  if (!ID.test(id) || !["open", "pending", "resolved", "closed"].includes(status) || (priority && !["normal", "high", "urgent"].includes(priority))) return problem("", "admin.validation.badRequest");
  return guarded(() => setCaseStatus(id, status, priority || undefined));
}
