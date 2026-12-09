"use server";

import { updateTag } from "next/cache";
import type { AdminPermission } from "@/config/admin-permissions";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import { PROMOS_TAG, promoApi } from "@/lib/api/promo";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { validateBannerInput, validatePlacementInput, type PromoFieldError } from "@/lib/promo/validate";
import type { BulkResult, MutationContext } from "@/types/admin";
import type { PromoAnalytics, PromoBanner, PromoPlacement } from "@/types/promo";

/*
 * Promo banner mutations (Package 3). Each checks its permission on the
 * server, validates, passes the reason to the audit log and revalidates the
 * public banner cache when something live may have changed. The backend checks
 * the same permissions again.
 */

type Outcome<T> = Promise<ActionResult<T>>;
const ID = /^[a-z0-9_.:-]{1,80}$/i;

async function fail<T>(key: "badRequest" | "reasonRequired"): Outcome<T> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t(key === "badRequest" ? "admin.validation.badRequest" : "admin.validation.reasonRequired") };
}

async function invalid<T>(errors: Record<string, PromoFieldError>): Outcome<T> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`admin.validation.${key}`)])) };
}

async function perform<T>(permission: AdminPermission, reason: unknown, work: (ctx: MutationContext) => Promise<T>, options: { reasonRequired?: boolean; revalidate?: boolean } = {}): Outcome<T> {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (options.reasonRequired && text.length < 5) return fail("reasonRequired");
  try {
    const staff = await requirePermission(permission);
    const data = await work(contextFor(staff, text));
    if (options.revalidate) updateTag(PROMOS_TAG);
    return { ok: true, data };
  } catch (error) {
    const { t } = await getRequestI18n();
    if (isApiError(error) && error.status === 409 && error.fieldErrors.version) return { ok: false, message: t("cms.errors.staleVersion"), fieldErrors: { version: "stale" } };
    if (isApiError(error) && error.fieldErrors.desktopImage === "image_required") return { ok: false, message: t("promo.errors.imageRequired") };
    if (isApiError(error) && error.fieldErrors.placements === "placement_required") return { ok: false, message: t("promo.errors.placementRequired") };
    if (isApiError(error) && error.fieldErrors.key === "key_taken") return { ok: false, message: t("promo.errors.keyTaken"), fieldErrors: { key: t("promo.errors.keyTaken") } };
    if (isApiError(error) && error.fieldErrors.key === "key_in_use") return { ok: false, message: t("promo.errors.keyInUse"), fieldErrors: { key: t("promo.errors.keyInUse") } };
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

export async function createBannerAction(input: unknown): Outcome<{ id: string }> {
  const result = validateBannerInput(input);
  if (!result.ok) return invalid(result.errors);
  return perform("promos.manage", "Banner created", async (ctx) => ({ id: (await promoApi().banners.create(result.value, ctx)).id }));
}

/** Saving a live banner changes the public site at once, so it revalidates. */
export async function updateBannerAction(id: string, input: unknown, baseVersion: number): Outcome<{ version: number }> {
  if (!ID.test(id) || !Number.isInteger(baseVersion)) return fail("badRequest");
  const result = validateBannerInput(input);
  if (!result.ok) return invalid(result.errors);
  return perform("promos.manage", "", async (ctx) => ({ version: (await promoApi().banners.update(id, result.value, baseVersion, ctx)).version }), { revalidate: true });
}

export async function duplicateBannerAction(id: string): Outcome<{ id: string }> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("promos.manage", "Banner duplicated", async (ctx) => ({ id: (await promoApi().banners.duplicate(id, ctx)).id }));
}

export async function setBannerStateAction(id: string, state: unknown, reason: string): Outcome<PromoBanner> {
  if (!ID.test(id) || (state !== "published" && state !== "draft" && state !== "archived")) return fail("badRequest");
  return perform("promos.publish", reason, (ctx) => promoApi().banners.setState(id, state, ctx), { revalidate: true, reasonRequired: state === "archived" });
}

export async function bulkBannerAction(ids: unknown, action: "publish" | "unpublish" | "archive", reason: string): Outcome<BulkResult[]> {
  const list = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && ID.test(id)).slice(0, 100) : [];
  if (!list.length || (action !== "publish" && action !== "unpublish" && action !== "archive")) return fail("badRequest");
  return perform("promos.publish", reason, (ctx) => promoApi().banners.bulk(list, action, ctx), { revalidate: true, reasonRequired: action === "archive" });
}

/** Placement definitions: Super Admin only (promos.placements), always with a reason. */
export async function savePlacementAction(id: string, input: unknown, reason: string): Outcome<PromoPlacement> {
  if (id !== "new" && !ID.test(id)) return fail("badRequest");
  const result = validatePlacementInput(input);
  if (!result.ok) return invalid(result.errors);
  return perform("promos.placements", reason, (ctx) => promoApi().placements.save(id, result.value, ctx), { revalidate: true, reasonRequired: true });
}

export async function promoAnalyticsAction(from: string, to: string, filters: { placement?: string; campaign?: string; bannerId?: string }): Outcome<PromoAnalytics> {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(from) || !day.test(to) || from > to) return fail("badRequest");
  return perform("promos.view", "", () => promoApi().analytics({ from, to, ...filters }));
}

/** FormDialog adapter: values arrive as strings (devices comma-separated). */
export async function savePlacementFormAction(id: string, values: Record<string, string>, reason: string): Outcome<PromoPlacement> {
  return savePlacementAction(id, { ...values, devices: (values.devices ?? "").split(",").filter(Boolean), active: values.active !== "no" }, reason);
}
