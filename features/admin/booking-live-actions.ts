"use server";

/*
 * File: features/admin/booking-live-actions.ts — cancel and change a booking on the Stayverz API (web Sprint 5).
 *
 * Why: the booking page's two money-moving actions go through PreviewDialog (components/admin/preview-dialog.tsx):
 * first a preview (what would be refunded / what the new dates cost), then the action itself with a reason for the
 * audit log. The previews are formatted here, on the server, in the staff member's language, so the dialog only
 * shows lines. The API checks the permission and the rules again.
 *
 * Actions:
 *   previewCancelAction(id, { onBehalfOf })                 → GET  /v1/admin/bookings/:id/cancel-preview
 *   cancelBookingAction(id, { onBehalfOf }, reason)         → POST /v1/admin/bookings/:id/cancel
 *   previewChangeAction(id, { checkIn, checkOut, guests })  → GET  /v1/admin/bookings/:id/changes/preview
 *   changeBookingAction(id, { checkIn, checkOut, guests }, reason) → POST /v1/admin/bookings/:id/changes
 * Permission: reservations.manage (API: bookings.manage).
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import type { PreviewLine, PreviewResult } from "@/components/admin/preview-dialog";
import { requirePermission } from "@/lib/auth/admin";
import { isIsoDate, toIsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";
import { cancelBooking, cancelPreview, changeBooking, changePreview, type CancelFor, type ChangeInput } from "@/services/stayverz/bookings";

type Values = Record<string, string>;
const ID = /^[0-9a-f-]{36}$/i;
const CANCEL_FOR: readonly CancelFor[] = ["stayverz", "guest", "host"];

/** Runs one call with the permission check; API errors come back as the dialog's message and field errors. */
async function guarded<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission("reservations.manage");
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

const forOf = (values: Values): CancelFor => (CANCEL_FOR.includes(values.onBehalfOf as CancelFor) ? (values.onBehalfOf as CancelFor) : "stayverz");

/** The refund that cancelling would pay, for the chosen "on behalf of". */
export async function previewCancelAction(id: string, values: Values): Promise<ActionResult<PreviewResult>> {
  if (!ID.test(id)) return badRequest();
  const onBehalfOf = forOf(values);
  return guarded(async () => {
    const [p, { t, format }] = await Promise.all([cancelPreview(id, onBehalfOf), getRequestI18n()]);
    const lines: PreviewLine[] = [
      { label: t("admin.bookings.paidSoFar"), value: format.money(p.paid) },
      ...(p.unpaidBalanceCancelled > 0 ? [{ label: t("admin.bookings.balanceNotCollected"), value: format.money(p.unpaidBalanceCancelled), tone: "muted" as const }] : []),
      { label: t("admin.bookings.refundRule"), value: onBehalfOf === "guest" ? t("admin.bookings.refundByPolicy", { policy: p.policy ?? "—", percent: format.number(p.refundPercent) }) : t("admin.bookings.refundFull") },
      { label: t("admin.bookings.refundToGuest"), value: format.money(p.refund), tone: "strong" },
    ];
    const note = p.paid === 0 ? t("admin.bookings.cancelUnpaidNote") : onBehalfOf === "host" ? t("admin.bookings.cancelHostNote") : onBehalfOf === "guest" ? t("admin.bookings.cancelGuestNote") : t("admin.bookings.cancelStayverzNote");
    return { lines, note, blocked: p.canCancel ? null : t("admin.bookings.cannotCancel") };
  });
}

export async function cancelBookingAction(id: string, values: Values, reason: string): Promise<ActionResult<null>> {
  if (!ID.test(id)) return badRequest();
  return guarded(async () => {
    await cancelBooking(id, reason, forOf(values));
    return null;
  });
}

/** New dates / guests from the dialog; only what is filled in and different from today's values is sent. */
function changeInput(values: Values): ChangeInput | null {
  const checkIn = (values.checkIn ?? "").trim();
  const checkOut = (values.checkOut ?? "").trim();
  const guests = Number.parseInt((values.guests ?? "").trim(), 10);
  if ((checkIn && !isIsoDate(checkIn)) || (checkOut && !isIsoDate(checkOut))) return null;
  return {
    ...(checkIn ? { checkIn: toIsoDate(checkIn) } : {}),
    ...(checkOut ? { checkOut: toIsoDate(checkOut) } : {}),
    ...(Number.isInteger(guests) && guests > 0 ? { guests } : {}),
  };
}

/** Before → after for new dates / guests: the guest's total, the host's payout and what happens to the money. */
export async function previewChangeAction(id: string, values: Values): Promise<ActionResult<PreviewResult>> {
  const input = changeInput(values);
  if (!ID.test(id) || !input) return badRequest();
  return guarded(async () => {
    const [p, { t, format }] = await Promise.all([changePreview(id, input), getRequestI18n()]);
    const range = (s: { checkIn: string; checkOut: string; guests: number }) =>
      `${format.date(toIsoDate(s.checkIn), "dayMonth")} – ${format.date(toIsoDate(s.checkOut), "dayMonthYear")} · ${t("admin.bookings.guestsCount", { count: format.number(s.guests) })}`;
    const signed = (amount: number) => (amount > 0 ? `+ ${format.money(amount)}` : amount < 0 ? `− ${format.money(-amount)}` : format.money(0));
    const lines: PreviewLine[] = [
      { label: t("admin.bookings.now"), value: range(p.before), tone: "muted" },
      { label: t("admin.bookings.after"), value: range(p.after) },
      { label: t("admin.bookings.guestTotal"), value: `${format.money(p.before.total)} → ${format.money(p.after.total)}` },
      { label: t("admin.bookings.hostPayout"), value: `${format.money(p.before.hostPayout)} → ${format.money(p.after.hostPayout)}` },
      { label: t("admin.bookings.guestDifference"), value: signed(p.guestDelta), tone: "strong" },
    ];
    const note = p.settlement === "guest_pays" ? t("admin.bookings.settleGuestPays") : p.settlement === "refund" ? t("admin.bookings.settleRefund") : t("admin.bookings.settleNone");
    return { lines, note, blocked: p.openChangeCode ? t("admin.bookings.openChange", { code: p.openChangeCode }) : null };
  });
}

export async function changeBookingAction(id: string, values: Values, reason: string): Promise<ActionResult<null>> {
  const input = changeInput(values);
  if (!ID.test(id) || !input) return badRequest();
  return guarded(async () => {
    await changeBooking(id, input, reason);
    return null;
  });
}
