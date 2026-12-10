"use server";

/*
 * File: features/admin/money-actions.ts — refunds and host payouts on the Stayverz API (web Sprint 6).
 *
 * Why: the live Finance screens act on money: try a failed refund again, close a refund sent by hand, run the payout
 * run, and move a payout through its steps (recommend → approve → pay; send back; cancel). Each button or dialog
 * calls one of these; they check the console permission, then the API checks its own (refunds.approve,
 * payouts.initiate / recommend / approve / pay) and the payout rules (four-eyes, host lock).
 *
 * Actions → API:
 *   retryRefundAction(id)                        POST /v1/admin/refunds/:id/retry
 *   completeRefundAction(id, { reference }, note) POST /v1/admin/refunds/:id/complete
 *   runPayoutsAction()                           POST /v1/admin/payouts/run
 *   payoutStepAction(id, step, { reference? }, note) POST /v1/admin/payouts/:id/recommend|approve|send-back|pay|cancel
 * The reason typed in the dialog is sent as the note (kept with the payout's history and in the audit log).
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { completeRefund, payoutStep, retryRefund, runPayouts, type PayoutAction } from "@/services/stayverz/money";

const ID = /^[0-9a-f-]{36}$/i;
const STEPS: readonly PayoutAction[] = ["recommend", "approve", "send_back", "pay", "cancel"];

/** Runs one call with the permission check; API errors come back as the dialog's message and field errors. */
async function guarded<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission("finance.manage");
    return { ok: true, data: await work() };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function badRequest<T>(): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.badRequest") };
}

export async function retryRefundAction(id: string): Promise<ActionResult<null>> {
  if (!ID.test(id)) return badRequest();
  return guarded(async () => {
    await retryRefund(id);
    return null;
  });
}

export async function completeRefundAction(id: string, values: Record<string, string>, note: string): Promise<ActionResult<null>> {
  const reference = (values.reference ?? "").trim();
  if (!ID.test(id)) return badRequest();
  if (reference.length < 3) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { reference: t("admin.money.referenceRule") } };
  }
  return guarded(async () => {
    await completeRefund(id, reference, note || undefined);
    return null;
  });
}

export async function runPayoutsAction(): Promise<ActionResult<number>> {
  return guarded(() => runPayouts());
}

export async function payoutStepAction(id: string, step: PayoutAction, values: Record<string, string>, note: string): Promise<ActionResult<null>> {
  if (!ID.test(id) || !STEPS.includes(step)) return badRequest();
  const reference = (values.reference ?? "").trim();
  if (step === "pay" && reference.length < 3) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { reference: t("admin.money.referenceRule") } };
  }
  return guarded(async () => {
    await payoutStep(id, step, { note: note || undefined, reference: step === "pay" ? reference : undefined });
    return null;
  });
}
