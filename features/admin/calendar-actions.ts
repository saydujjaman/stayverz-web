"use server";

import { adminApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { isIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";

/* Property-wise calendar: custom nightly prices. Blocking and opening nights reuse setAvailabilityAction. */

const ID = /^[a-z0-9_.:-]{1,80}$/i;

export async function setCalendarPriceAction(listingId: string, dates: string[], price: number | null, reason: string): Promise<ActionResult<{ changed: number; skipped: number }>> {
  const { t } = await getRequestI18n();
  const valid = Array.isArray(dates) ? dates.filter((day): day is IsoDate => typeof day === "string" && isIsoDate(day)) : [];
  if (!ID.test(listingId) || valid.length === 0 || valid.length !== dates.length || valid.length > 366) return { ok: false, message: t("admin.validation.badRequest") };
  if (price !== null && (typeof price !== "number" || !Number.isInteger(price) || price < 1 || price > 1_000_000)) return { ok: false, message: t("admin.calendar.priceInvalid") };
  if (typeof reason !== "string" || reason.trim().length < 5) return { ok: false, message: t("admin.validation.reasonRequired") };
  try {
    const staff = await requirePermission("listings.manage");
    const result = await adminApi().calendar.setPrices(listingId, valid, price, contextFor(staff, reason.trim().slice(0, 500)));
    return { ok: true, data: { changed: result.changed, skipped: result.skipped.length } };
  } catch (error) {
    const message = isApiError(error) && error.message === "Those nights are booked." ? t("admin.calendar.bookedLocked") : userMessageFor(error, t);
    return { ok: false, message };
  }
}
