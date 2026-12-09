"use server";

import { updateTag } from "next/cache";
import type { AdminPermission } from "@/config/admin-permissions";
import { BRANDING_TAG, brandingApi } from "@/lib/api/branding";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { validateIdentity } from "@/lib/branding/validate";
import { getRequestI18n } from "@/lib/i18n/server";
import type { MutationContext } from "@/types/admin";
import { BRAND_ASSET_SLOTS, type BrandAssetSlot, type BrandingState, type BrandRevision } from "@/types/branding";

/*
 * Branding mutations (Package 4). Drafts never touch the public site; only
 * publish and rollback revalidate the branding cache. Each action checks its
 * permission on the server and the backend checks it again.
 */

type Outcome<T> = Promise<ActionResult<T>>;
const ID = /^[a-z0-9_.:-]{1,80}$/i;

async function perform<T>(permission: AdminPermission, reason: unknown, work: (ctx: MutationContext) => Promise<T>, options: { reasonRequired?: boolean; publish?: boolean } = {}): Outcome<T> {
  const text = typeof reason === "string" ? reason.trim().slice(0, 500) : "";
  const { t } = await getRequestI18n();
  if (options.reasonRequired && text.length < 5) return { ok: false, message: t("admin.validation.reasonRequired") };
  try {
    const staff = await requirePermission(permission);
    const data = await work(contextFor(staff, text));
    if (options.publish) updateTag(BRANDING_TAG);
    return { ok: true, data };
  } catch (error) {
    if (isApiError(error) && error.status === 409 && error.fieldErrors.version) return { ok: false, message: t("branding.errors.stale"), fieldErrors: { version: "stale" } };
    if (isApiError(error) && error.fieldErrors.colors === "contrast") return { ok: false, message: t("branding.errors.contrast") };
    if (isApiError(error) && error.fieldErrors.draft === "no_changes") return { ok: false, message: t("branding.errors.noChanges") };
    if (isApiError(error) && error.fieldErrors.revision === "already_current") return { ok: false, message: t("branding.errors.alreadyCurrent") };
    if (isApiError(error) && Object.keys(error.fieldErrors).some((key) => key.startsWith("assets."))) return { ok: false, message: t("branding.errors.asset") };
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

export async function saveBrandDraftAction(input: unknown, baseVersion: number): Outcome<BrandingState> {
  const source = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const identity = validateIdentity(source.identity);
  const { t } = await getRequestI18n();
  if (!identity.ok) return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: Object.fromEntries(Object.entries(identity.errors).map(([field, key]) => [field, t(`admin.validation.${key}`)])) };
  const rawAssets = typeof source.assets === "object" && source.assets !== null ? (source.assets as Record<string, unknown>) : {};
  const assets = {} as Record<BrandAssetSlot, string | null>;
  for (const slot of BRAND_ASSET_SLOTS) {
    const value = rawAssets[slot];
    if (value !== null && value !== undefined && (typeof value !== "string" || !ID.test(value))) return { ok: false, message: t("admin.validation.badRequest") };
    assets[slot] = typeof value === "string" ? value : null;
  }
  if (!Number.isInteger(baseVersion) || baseVersion < 0) return { ok: false, message: t("admin.validation.badRequest") };
  return perform("branding.edit", "Branding draft saved", (ctx) => brandingApi().saveDraft({ identity: identity.value, assets }, baseVersion, ctx));
}

export async function discardBrandDraftAction(reason: string): Outcome<BrandingState> {
  return perform("branding.edit", reason, (ctx) => brandingApi().discardDraft(ctx));
}

/** Major change: needs a reason and goes live everywhere within the cache window. */
export async function publishBrandingAction(baseVersion: number, reason: string): Outcome<BrandingState> {
  if (!Number.isInteger(baseVersion) || baseVersion < 0) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.badRequest") };
  }
  return perform("branding.publish", reason, (ctx) => brandingApi().publish(baseVersion, ctx), { reasonRequired: true, publish: true });
}

export async function rollbackBrandingAction(revisionId: string, reason: string): Outcome<BrandingState> {
  const { t } = await getRequestI18n();
  if (!ID.test(revisionId)) return { ok: false, message: t("admin.validation.badRequest") };
  return perform("branding.rollback", reason, (ctx) => brandingApi().rollback(revisionId, ctx), { reasonRequired: true, publish: true });
}

export async function brandRevisionAction(revisionId: string): Outcome<BrandRevision> {
  const { t } = await getRequestI18n();
  if (!ID.test(revisionId)) return { ok: false, message: t("admin.validation.badRequest") };
  return perform("branding.view", "", async () => {
    const revision = await brandingApi().revision(revisionId);
    if (!revision) throw new Error("not found");
    return revision;
  });
}
