"use server";

import { updateTag } from "next/cache";
import { SENSITIVE_PERMISSIONS, type AdminPermission } from "@/config/admin-permissions";
import { adminApi, adminListingsApi, adminOpsApi, adminUsersApi, BLOG_TAG, isLiveArea } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { omit } from "@/lib/admin/format";
import {
  permissionsFrom,
  validateAdminInput,
  validateRoleTemplate,
  validateAuthor,
  validateBlogPostInput,
  validateCategory,
  validateCommission,
  validateCouponInput,
  validateListingConfig,
  validateListingInput,
  validateOfferInput,
  validateSettings,
  validateTheme,
  validateUserInput,
  validateUserPatch,
  type Validated,
} from "@/lib/admin/validate";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { isIsoDate, isIsoMonth, addDays, firstDayOfMonth, lastDayOfMonth, toIsoDate, toIsoMonth, type IsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";
import type {
  AccountStatus,
  AdminAccount,
  BlogLocale,
  BlogStatus,
  BulkResult,
  ConversationStatus,
  CoHostLink,
  ListingModeration,
  ListingVisibility,
  MutationContext,
  PayoutStatus,
  ReservationStatus,
  SettingsSection,
  TicketPriority,
  TicketStatus,
  VerificationStatus,
} from "@/types/admin";

/*
 * Admin mutations. Each one: checks the permission on the server, validates
 * the input, requires a reason for sensitive actions, and passes the reason
 * on so the audit log records it. The backend repeats the permission check.
 */

type Outcome<T> = Promise<ActionResult<T>>;

const ID = /^[a-z0-9_.:-]{1,80}$/i;

function oneOf<const T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && options.some((option) => option === value);
}

async function fail<T>(key: "badRequest" | "reasonRequired"): Outcome<T> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t(key === "badRequest" ? "admin.validation.badRequest" : "admin.validation.reasonRequired") };
}

async function invalid<T>(result: Extract<Validated<unknown>, { ok: false }>): Outcome<T> {
  const { t } = await getRequestI18n();
  const fieldErrors = Object.fromEntries(Object.entries(result.errors).map(([field, key]) => [field, t(`admin.validation.${key}`)]));
  return { ok: false, message: t("admin.validation.fixFields"), fieldErrors };
}

async function perform<T>(permission: AdminPermission, reason: unknown, work: (ctx: MutationContext) => Promise<T>, options: { reasonRequired?: boolean; tags?: string[] } = {}): Outcome<T> {
  const text = typeof reason === "string" ? reason.trim() : "";
  const required = options.reasonRequired ?? SENSITIVE_PERMISSIONS.includes(permission);
  if (required && text.length < 5) return fail("reasonRequired");
  try {
    const staff = await requirePermission(permission);
    const data = await work(contextFor(staff, text));
    for (const tag of options.tags ?? []) updateTag(tag);
    return { ok: true, data };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

const api = adminApi;

// ------------------------------------------------------------------ users
// The Users area goes through adminUsersApi(): the Stayverz API once config/live-areas.ts lists "users"
// (web Sprint 2), otherwise the sample data. Other areas keep using api().users.

export async function createUserAction(input: unknown): Outcome<{ id: string; referralProblem: string | null }> {
  const result = validateUserInput(input);
  if (!result.ok) return invalid(result);
  return perform("users.create", "Account created by admin", async (ctx) => {
    const { referralCode, ...account } = result.value;
    const user = await adminUsersApi().create(account, ctx);
    let referralProblem: string | null = null;
    // Referrals still use sample data: a live account cannot be linked to a sample referral code yet.
    if (referralCode && isLiveArea("users")) {
      const { t } = await getRequestI18n();
      referralProblem = t("admin.users.referralLater");
    } else if (referralCode) {
      // Attribution is permanent and checked by the referral service (exists, not self, not already referred).
      try {
        await adminOpsApi().referrals.attribute(user.id, referralCode, { phone: account.phone || null }, ctx);
      } catch (error) {
        referralProblem = isApiError(error) ? error.message : "Referral code not applied.";
      }
    }
    return { id: user.id, referralProblem };
  }, { reasonRequired: false });
}

export async function updateUserAction(id: string, input: unknown): Outcome<null> {
  const result = validateUserPatch(input);
  if (!ID.test(id)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform("users.manage", "", async (ctx) => {
    await adminUsersApi().update(id, result.value, ctx);
    return null;
  });
}

export async function setUserStatusAction(id: string, status: AccountStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["active", "blocked", "suspended"] as const)) return fail("badRequest");
  return perform("users.manage", reason, async (ctx) => {
    await adminUsersApi().setStatus(id, status, ctx);
    return null;
  }, { reasonRequired: status !== "active" });
}

export async function setVerificationAction(id: string, status: VerificationStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["verified", "rejected", "unverified"] as const)) return fail("badRequest");
  return perform("users.verify", reason, async (ctx) => {
    await adminUsersApi().setVerification(id, status, ctx);
    return null;
  }, { reasonRequired: status !== "verified" });
}

export async function accessDocumentsAction(id: string, reason: string) {
  if (!ID.test(id)) return fail<Awaited<ReturnType<ReturnType<typeof api>["users"]["accessDocuments"]>>>("badRequest");
  return perform("users.documents", reason, (ctx) => adminUsersApi().accessDocuments(id, ctx));
}

export async function passwordResetAction(id: string, reason: string): Outcome<{ sentTo: string }> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("users.password_reset", reason, (ctx) => adminUsersApi().sendPasswordReset(id, ctx));
}

export async function setCoHostAction(hostId: string, coHostId: string, scope: CoHostLink["scope"] | null, reason: string, listingIds?: unknown): Outcome<null> {
  if (!ID.test(hostId) || !ID.test(coHostId) || (scope !== null && !oneOf(scope, ["full", "calendar", "messages"] as const))) return fail("badRequest");
  const listings = listingIds === undefined ? undefined : listingIdList(listingIds);
  if (listings === null) return fail("badRequest");
  return perform("users.manage", reason, async (ctx) => {
    await api().users.setCoHost(hostId, coHostId, scope, ctx, listings);
    return null;
  }, { reasonRequired: scope === null });
}

// ------------------------------------------------------------------ listings and reservations

export async function createListingAction(hostId: string, input: unknown): Outcome<{ id: string }> {
  const result = validateListingInput(input);
  if (!ID.test(hostId)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform("listings.create", "Created on the host's behalf", async (ctx) => ({ id: (await api().listings.create(hostId, result.value, ctx)).id }), { reasonRequired: false });
}

export async function updateListingAction(id: string, input: unknown, reason: string): Outcome<null> {
  const result = validateListingInput(input);
  if (!ID.test(id)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform("listings.manage", reason, async (ctx) => {
    await api().listings.update(id, result.value, ctx);
    return null;
  });
}

export async function setListingStatusAction(id: string, status: ListingModeration, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["approved", "rejected", "suspended", "pending"] as const)) return fail("badRequest");
  return perform("listings.moderate", reason, async (ctx) => {
    await adminListingsApi().setStatus(id, status, ctx);
    return null;
  }, { reasonRequired: status === "rejected" || status === "suspended" });
}

export async function requestListingChangesAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("listings.moderate", reason, async (ctx) => {
    await adminListingsApi().requestChanges(id, ctx);
    return null;
  }, { reasonRequired: true });
}

export async function setVisibilityAction(id: string, visibility: ListingVisibility, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(visibility, ["listed", "unlisted"] as const)) return fail("badRequest");
  return perform("listings.manage", reason, async (ctx) => {
    await adminListingsApi().setVisibility(id, visibility, ctx);
    return null;
  });
}

export async function loadAvailabilityAction(id: string, month: string) {
  if (!ID.test(id) || !isIsoMonth(month)) return fail<Awaited<ReturnType<ReturnType<typeof api>["listings"]["availability"]>>>("badRequest");
  const iso = toIsoMonth(month);
  return perform("listings.view", "", () => adminListingsApi().availability(id, firstDayOfMonth(iso), lastDayOfMonth(iso)), { reasonRequired: false });
}

export async function setAvailabilityAction(id: string, dates: string[], blocked: boolean, reason: string): Outcome<null> {
  if (!ID.test(id) || !Array.isArray(dates) || dates.length === 0 || dates.length > 366 || typeof blocked !== "boolean") return fail("badRequest");
  const valid: IsoDate[] = [];
  for (const day of dates) {
    if (typeof day !== "string" || !isIsoDate(day)) return fail("badRequest");
    valid.push(toIsoDate(day));
  }
  return perform("listings.manage", reason, async (ctx) => {
    await adminListingsApi().setAvailability(id, valid, blocked, ctx);
    return null;
  });
}

/** Every date from `from` to `to` (inclusive), for bulk block/open. */
export async function setAvailabilityRangeAction(id: string, from: string, to: string, blocked: boolean, reason: string): Outcome<null> {
  if (!isIsoDate(from) || !isIsoDate(to) || to < from) return fail("badRequest");
  const dates: string[] = [];
  for (let day = toIsoDate(from); day <= to && dates.length <= 366; day = addDays(day, 1)) dates.push(day);
  return setAvailabilityAction(id, dates, blocked, reason);
}

export async function setReservationStatusAction(id: string, status: ReservationStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["confirmed", "cancelled", "declined", "completed"] as const)) return fail("badRequest");
  return perform("reservations.manage", reason, async (ctx) => {
    await api().reservations.setStatus(id, status, ctx);
    return null;
  }, { reasonRequired: status === "cancelled" || status === "declined" });
}

// ------------------------------------------------------------------ finance

export async function setPayoutStatusAction(id: string, status: PayoutStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["processing", "completed", "failed", "pending"] as const)) return fail("badRequest");
  return perform("finance.manage", reason, async (ctx) => {
    await api().finance.setPayoutStatus(id, status, ctx);
    return null;
  });
}

export async function decideRefundAction(id: string, decision: "approved" | "rejected", reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(decision, ["approved", "rejected"] as const)) return fail("badRequest");
  return perform("finance.manage", reason, async (ctx) => {
    await api().finance.decideRefund(id, decision, ctx);
    return null;
  });
}

export async function setCommissionAction(input: unknown, reason: string): Outcome<null> {
  const result = validateCommission(input);
  if (!result.ok) return invalid(result);
  return perform("finance.commission", reason, async (ctx) => {
    await api().finance.setCommission(result.value, ctx);
    return null;
  });
}

// ------------------------------------------------------------------ coupons and offers

export async function saveCouponAction(id: string | null, input: unknown): Outcome<{ id: string }> {
  const result = validateCouponInput(input);
  if (id !== null && !ID.test(id)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform("coupons.manage", "", async (ctx) => ({ id: (await api().coupons.save(id, result.value, ctx)).id }));
}

export async function setCouponActiveAction(id: string, active: boolean, reason: string): Outcome<null> {
  if (!ID.test(id) || typeof active !== "boolean") return fail("badRequest");
  return perform("coupons.manage", reason, async (ctx) => {
    await api().coupons.setActive(id, active, ctx);
    return null;
  });
}

export async function deleteCouponAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("coupons.delete", reason, async (ctx) => {
    await api().coupons.remove(id, ctx);
    return null;
  }, { reasonRequired: true });
}

export async function saveOfferAction(id: string | null, input: unknown): Outcome<{ id: string }> {
  const result = validateOfferInput(input);
  if (id !== null && !ID.test(id)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform("coupons.manage", "", async (ctx) => ({ id: (await api().offers.save(id, result.value, ctx)).id }));
}

export async function setOfferEnabledAction(id: string, enabled: boolean, reason: string): Outcome<null> {
  if (!ID.test(id) || typeof enabled !== "boolean") return fail("badRequest");
  return perform("coupons.manage", reason, async (ctx) => {
    await api().offers.setEnabled(id, enabled, ctx);
    return null;
  });
}

export async function deleteOfferAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("coupons.delete", reason, async (ctx) => {
    await api().offers.remove(id, ctx);
    return null;
  }, { reasonRequired: true });
}

// ------------------------------------------------------------------ blog

/**
 * Saves the article's working copy (never the public copy). New articles need
 * blog.create, edits blog.manage. `baseVersion` makes the API refuse a save
 * that would overwrite a newer one (409), which protects autosave races.
 */
export async function saveBlogPostAction(id: string | null, input: unknown, options: { baseVersion?: number; autosave?: boolean } = {}): Outcome<{ id: string; version: number; updatedAt: string }> {
  const result = validateBlogPostInput(input);
  if (id !== null && !ID.test(id)) return fail("badRequest");
  if (options.baseVersion !== undefined && (!Number.isInteger(options.baseVersion) || options.baseVersion < 0)) return fail("badRequest");
  if (!result.ok) return invalid(result);
  return perform(id ? "blog.manage" : "blog.create", "", async (ctx) => {
    const post = await api().blog.save(id, result.value, ctx, { baseVersion: options.baseVersion, autosave: options.autosave === true });
    return { id: post.id, version: post.version, updatedAt: post.updatedAt };
  });
}

const STATUS_PERMISSION: Record<Exclude<BlogStatus, "draft">, AdminPermission> = { published: "blog.publish", scheduled: "blog.publish", unpublished: "blog.unpublish", archived: "blog.delete" };

/** Publish, schedule, unpublish or archive. Each needs its own permission; archiving needs a reason. */
export async function setBlogStatusAction(id: string, status: BlogStatus, publishAt: string | null, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["draft", "published", "scheduled", "unpublished", "archived"] as const)) return fail("badRequest");
  let when: string | null = null;
  if (status === "scheduled") {
    const date = typeof publishAt === "string" ? new Date(publishAt) : null;
    if (!date || Number.isNaN(date.getTime()) || date.getTime() < Date.now()) return fail("badRequest");
    when = date.toISOString();
  }
  // "draft" is the old name for taking an article offline.
  const next = status === "draft" ? "unpublished" : status;
  return perform(STATUS_PERMISSION[next], reason, async (ctx) => {
    await api().blog.setStatus(id, next, when, ctx);
    return null;
  }, { tags: [BLOG_TAG], reasonRequired: next === "archived" });
}

export async function deleteBlogPostAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("blog.delete", reason, async (ctx) => {
    await api().blog.remove(id, ctx);
    return null;
  }, { reasonRequired: true, tags: [BLOG_TAG] });
}

export async function checkSlugAction(slug: string, locale: BlogLocale, excludeId: string | null): Outcome<boolean> {
  if (typeof slug !== "string" || slug.length > 90 || !oneOf(locale, ["en", "bn"] as const)) return fail("badRequest");
  return perform("blog.manage", "", () => api().blog.slugAvailable(slug, locale, excludeId && ID.test(excludeId) ? excludeId : null));
}

export async function saveCategoryAction(input: unknown): Outcome<null> {
  const result = validateCategory(input);
  if (!result.ok) return invalid(result);
  return perform("blog.manage", "", async (ctx) => {
    await api().blog.saveCategory(result.value, ctx);
    return null;
  }, { tags: [BLOG_TAG] });
}

export async function saveAuthorAction(input: unknown): Outcome<null> {
  const result = validateAuthor(input);
  if (!result.ok) return invalid(result);
  return perform("blog.manage", "", async (ctx) => {
    await api().blog.saveAuthor(result.value, ctx);
    return null;
  }, { tags: [BLOG_TAG] });
}

// ------------------------------------------------------------------ support

function message(body: unknown): string | null {
  const text = typeof body === "string" ? body.trim() : "";
  return text && text.length <= 4000 ? text : null;
}

export async function replyTicketAction(id: string, body: string): Outcome<null> {
  const text = message(body);
  if (!ID.test(id) || !text) return fail("badRequest");
  return perform("support.manage", "", async (ctx) => {
    await api().support.reply(id, text, ctx);
    return null;
  });
}

export async function addTicketNoteAction(id: string, body: string): Outcome<null> {
  const text = message(body);
  if (!ID.test(id) || !text) return fail("badRequest");
  return perform("support.manage", "", async (ctx) => {
    await api().support.addNote(id, text, ctx);
    return null;
  });
}

export async function updateTicketAction(id: string, patch: { status?: TicketStatus; priority?: TicketPriority; assigneeId?: string | null }): Outcome<null> {
  if (!ID.test(id) || typeof patch !== "object" || patch === null) return fail("badRequest");
  const clean: typeof patch = {};
  if (patch.status !== undefined) {
    if (!oneOf(patch.status, ["open", "pending", "resolved", "closed"] as const)) return fail("badRequest");
    clean.status = patch.status;
  }
  if (patch.priority !== undefined) {
    if (!oneOf(patch.priority, ["low", "normal", "high", "urgent"] as const)) return fail("badRequest");
    clean.priority = patch.priority;
  }
  if (patch.assigneeId !== undefined) {
    if (patch.assigneeId !== null && !ID.test(patch.assigneeId)) return fail("badRequest");
    clean.assigneeId = patch.assigneeId;
  }
  return perform("support.manage", "", async (ctx) => {
    await api().support.update(id, clean, ctx);
    return null;
  });
}

export async function openConversationAction(id: string, reason: string) {
  if (!ID.test(id)) return fail<Awaited<ReturnType<ReturnType<typeof api>["support"]["openConversation"]>>>("badRequest");
  return perform("chat.private", reason, (ctx) => api().support.openConversation(id, ctx));
}

export async function replyConversationAction(id: string, body: string, reason: string) {
  const text = message(body);
  if (!ID.test(id) || !text) return fail<Awaited<ReturnType<ReturnType<typeof api>["support"]["replyConversation"]>>>("badRequest");
  return perform("chat.private", reason, (ctx) => api().support.replyConversation(id, text, ctx));
}

// ------------------------------------------------------------------ settings and admins

const SECTIONS: readonly SettingsSection[] = ["commission", "booking", "cancellation", "coupons", "notifications", "blog", "security"];

export async function saveSettingsAction(section: SettingsSection, input: unknown, reason: string): Outcome<null> {
  if (!oneOf(section, SECTIONS)) return fail("badRequest");
  const result = validateSettings(section, input);
  if (!result.ok) return invalid(result);
  const permission: AdminPermission = section === "security" ? "settings.critical" : section === "commission" ? "finance.commission" : "settings.manage";
  return perform(permission, reason, async (ctx) => {
    await api().settings.save(section, result.value, ctx);
    return null;
  }, { tags: section === "blog" ? [BLOG_TAG] : [] });
}

export async function saveThemeAction(input: unknown, reason: string): Outcome<null> {
  const result = validateTheme(input);
  if (!result.ok) return invalid(result);
  return perform("settings.critical", reason, async (ctx) => {
    await api().settings.saveTheme(result.value, ctx);
    return null;
  }, { tags: ["platform-config"] });
}

export async function setLanguageEnabledAction(code: string, enabled: boolean, reason: string): Outcome<null> {
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(code) || typeof enabled !== "boolean") return fail("badRequest");
  return perform("settings.critical", reason, async (ctx) => {
    await api().settings.setLanguageEnabled(code, enabled, ctx);
    return null;
  }, { tags: ["platform-config"] });
}

export async function setDefaultLanguageAction(code: string, reason: string): Outcome<null> {
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(code)) return fail("badRequest");
  return perform("settings.critical", reason, async (ctx) => {
    await api().settings.setDefaultLanguage(code, ctx);
    return null;
  }, { tags: ["platform-config"] });
}

export async function saveTranslationAction(code: string, key: string, text: string): Outcome<null> {
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(code) || typeof key !== "string" || !/^[\w.]{1,160}$/.test(key) || typeof text !== "string" || !text.trim() || text.length > 2000) return fail("badRequest");
  return perform("settings.manage", "", async (ctx) => {
    await api().settings.saveTranslation(code, key, text.trim(), ctx);
    return null;
  }, { tags: ["i18n", `i18n-${code}`] });
}

export async function inviteAdminAction(input: unknown, reason: string): Outcome<{ id: string }> {
  const result = validateAdminInput(input);
  if (!result.ok) return invalid(result);
  return perform("admins.manage", reason, async (ctx) => ({ id: (await api().admins.invite(result.value, ctx)).id }));
}

export async function setAdminPermissionsAction(id: string, permissions: unknown, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  const list = permissionsFrom(permissions);
  return perform("admins.manage", reason, async (ctx) => {
    await api().admins.setPermissions(id, list, ctx);
    return null;
  });
}

export async function setAdminAccessAction(id: string, access: unknown, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  const source = typeof access === "object" && access !== null ? (access as Record<string, unknown>) : {};
  const templateId = typeof source.templateId === "string" && ID.test(source.templateId) ? source.templateId : null;
  const overrides = typeof source.overrides === "object" && source.overrides !== null ? (source.overrides as Record<string, unknown>) : {};
  const value = { templateId, overrides: { granted: permissionsFrom(overrides.granted), revoked: permissionsFrom(overrides.revoked) } };
  return perform("admins.manage", reason, async (ctx) => {
    await api().admins.setAccess(id, value, ctx);
    return null;
  });
}

export async function saveRoleTemplateAction(id: string | null, input: unknown, reason: string): Outcome<{ id: string }> {
  if (id !== null && !ID.test(id)) return fail("badRequest");
  const result = validateRoleTemplate(input);
  if (!result.ok) return invalid(result);
  return perform("admins.manage", reason, async (ctx) => ({ id: (await api().admins.saveTemplate(id, result.value, ctx)).id }));
}

export async function setRoleTemplateActiveAction(id: string, active: boolean, reason: string): Outcome<null> {
  if (!ID.test(id) || typeof active !== "boolean") return fail("badRequest");
  return perform("admins.manage", reason, async (ctx) => {
    await api().admins.setTemplateActive(id, active, ctx);
    return null;
  });
}

export async function setAdminStatusAction(id: string, status: AdminAccount["status"], reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["active", "disabled"] as const)) return fail("badRequest");
  return perform("admins.manage", reason, async (ctx) => {
    await api().admins.setStatus(id, status, ctx);
    return null;
  });
}

export async function resetTwoFactorAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("users.two_factor_reset", reason, async (ctx) => {
    await api().admins.resetTwoFactor(id, ctx);
    return null;
  });
}

// ------------------------------------------------------------------ master spec additions

const idList = (value: unknown): string[] | null =>
  Array.isArray(value) && value.length > 0 && value.length <= 100 && value.every((item) => typeof item === "string" && ID.test(item)) ? [...new Set(value as string[])] : null;

/** Listing ids for a co-host's access; an empty list means all of the host's listings. */
const listingIdList = (value: unknown): string[] | null => (Array.isArray(value) && value.length === 0 ? [] : idList(value));

export async function createCoHostForHostAction(hostId: string, input: unknown, scope: CoHostLink["scope"], reason: string, listingIds: unknown = []): Outcome<{ id: string }> {
  const listings = listingIdList(listingIds);
  if (!ID.test(hostId) || !oneOf(scope, ["full", "calendar", "messages"] as const) || listings === null) return fail("badRequest");
  const result = validateUserInput({ ...(typeof input === "object" && input !== null ? input : {}), role: "co_host" });
  if (!result.ok) return invalid(result);
  const details = omit(result.value, ["role"]);
  return perform("users.manage", reason, async (ctx) => ({ id: (await api().users.createCoHost(hostId, details, scope, ctx, listings)).id }));
}

export async function bulkVerificationAction(ids: unknown, status: VerificationStatus, reason: string): Outcome<BulkResult[]> {
  const list = idList(ids);
  if (!list || !oneOf(status, ["verified", "rejected", "unverified"] as const)) return fail("badRequest");
  return perform("users.verify", reason, (ctx) => adminUsersApi().bulkVerification(list, status, ctx), { reasonRequired: true });
}

export async function bulkListingStatusAction(ids: unknown, status: ListingModeration, reason: string): Outcome<BulkResult[]> {
  const list = idList(ids);
  if (!list || !oneOf(status, ["approved", "rejected", "suspended"] as const)) return fail("badRequest");
  return perform("listings.moderate", reason, (ctx) => adminListingsApi().bulkStatus(list, status, ctx), { reasonRequired: status !== "approved" });
}

export async function saveListingConfigAction(input: unknown, reason: string): Outcome<null> {
  const result = validateListingConfig(input);
  if (!result.ok) return invalid(result);
  return perform("settings.manage", reason, async (ctx) => {
    await api().listingConfig.save(result.value, ctx);
    return null;
  });
}

export async function moderateConversationAction(id: string, status: ConversationStatus, reason: string): Outcome<null> {
  if (!ID.test(id) || !oneOf(status, ["active", "flagged", "archived"] as const)) return fail("badRequest");
  return perform("support.manage", reason, async (ctx) => {
    await api().support.moderateConversation(id, status, ctx);
    return null;
  });
}

export async function moderateMessageAction(conversationId: string, messageId: string, hidden: boolean, reason: string): Outcome<null> {
  if (!ID.test(conversationId) || !ID.test(messageId) || typeof hidden !== "boolean") return fail("badRequest");
  return perform("chat.private", reason, async (ctx) => {
    await api().support.moderateMessage(conversationId, messageId, hidden, ctx);
    return null;
  });
}
