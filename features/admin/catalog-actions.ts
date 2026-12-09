"use server";

/*
 * File: features/admin/catalog-actions.ts — saving listing categories, custom fields and amenities (web Sprint 4).
 *
 * Why: the Categories & amenities page (/admin/listing-categories) uses small dialogs (FormDialog). Each dialog sends
 * its values here as strings; these actions check the permission, turn the strings into the API's shapes and call
 * the Stayverz API (services/stayverz/catalog.ts). The API validates again and records every change.
 *
 * Value formats from the dialogs:
 *   flags     comma-separated chosen checkboxes, e.g. "active,multiUnit"
 *   options   one choice per line: "value | English label | Bangla label" (Bangla optional)
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { createCategory, createField, saveAmenity, updateCategory, updateField } from "@/services/stayverz/catalog";

type Values = Record<string, string>;
const ID = /^[0-9a-f-]{36}$/i;
const CODE = /^[a-z][a-z0-9_]{1,39}$/;

const text = (v: Values, key: string) => (v[key] ?? "").trim();
const optional = (v: Values, key: string) => text(v, key) || undefined;
const flag = (v: Values, name: string) => (v.flags ?? "").split(",").map((s) => s.trim()).includes(name);
const int = (v: Values, key: string) => {
  const n = Number.parseInt(text(v, key), 10);
  return Number.isFinite(n) ? n : undefined;
};

/** "value | English | Bangla" lines → API options. */
function options(raw: string) {
  return raw
    .split(/\r?\n/)
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter((parts) => parts[0])
    .map(([value, labelEn, labelBn]) => ({ value: value!, labelEn: labelEn || value!, ...(labelBn ? { labelBn } : {}) }));
}

/** Runs one save with the permission check and the API's field errors passed back to the dialog. */
async function save(work: () => Promise<void>): Promise<ActionResult<null>> {
  try {
    await requirePermission("listings.manage");
    await work();
    return { ok: true, data: null };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function badRequest(): Promise<ActionResult<null>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.badRequest") };
}

/** New category (parentId null = top level) or changes to one (id given). */
export async function saveCategoryAction(id: string | null, parentId: string | null, values: Values): Promise<ActionResult<null>> {
  if ((id && !ID.test(id)) || (parentId && !ID.test(parentId))) return badRequest();
  const common = {
    nameEn: text(values, "nameEn"),
    nameBn: optional(values, "nameBn"),
    icon: optional(values, "icon"),
    sort: int(values, "sort"),
    isMultiUnit: flag(values, "multiUnit"),
    ...(text(values, "scheduling") ? { scheduling: text(values, "scheduling") } : {}),
  };
  const policy = text(values, "defaultPolicyCode");
  if (id) {
    return save(() => updateCategory(id, { ...common, isActive: flag(values, "active"), defaultPolicyCode: policy || null }));
  }
  const code = text(values, "code").toLowerCase();
  if (!CODE.test(code)) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { code: t("admin.catalog.codeRule") } };
  }
  return save(() => createCategory({ ...common, code, kind: text(values, "kind") || "home", ...(parentId ? { parentId } : {}), ...(policy ? { defaultPolicyCode: policy } : {}) }));
}

/** Hides or shows a category in one click. */
export async function setCategoryShownAction(id: string, shown: boolean): Promise<ActionResult<null>> {
  if (!ID.test(id)) return badRequest();
  return save(() => updateCategory(id, { isActive: shown }));
}

/** New custom field on a category, or changes to one (its key and type stay). */
export async function saveFieldAction(categoryId: string, fieldId: string | null, values: Values): Promise<ActionResult<null>> {
  if (!ID.test(categoryId) || (fieldId && !ID.test(fieldId))) return badRequest();
  const common = {
    labelEn: text(values, "labelEn"),
    labelBn: optional(values, "labelBn"),
    helpText: optional(values, "helpText"),
    isRequired: flag(values, "required"),
    isPublic: flag(values, "public"),
    sort: int(values, "sort"),
    ...(text(values, "options") ? { options: options(values.options ?? "") } : {}),
  };
  if (fieldId) return save(() => updateField(fieldId, { ...common, isActive: flag(values, "active") }));
  const key = text(values, "key").toLowerCase();
  if (!CODE.test(key)) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { key: t("admin.catalog.codeRule") } };
  }
  return save(() => createField(categoryId, { ...common, key, type: text(values, "type") || "text" }));
}

/** New amenity or changes to one (code null = new; the code comes from the form). */
export async function saveAmenityAction(code: string | null, values: Values): Promise<ActionResult<null>> {
  const target = (code ?? text(values, "code")).toLowerCase();
  if (!CODE.test(target)) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { code: t("admin.catalog.codeRule") } };
  }
  return save(() =>
    saveAmenity(target, {
      nameEn: text(values, "nameEn"),
      nameBn: optional(values, "nameBn"),
      groupCode: text(values, "group").toLowerCase().replace(/\s+/g, "_") || "general",
      icon: optional(values, "icon"),
      sort: int(values, "sort"),
      isActive: flag(values, "active"),
    }),
  );
}
