import "server-only";

/*
 * File: services/stayverz/catalog.ts — listing categories, their custom fields and amenities on the Stayverz API
 * (web Sprint 4).
 *
 * Why: staff decide what kinds of places can be listed (Flats, Rooms, Resorts …), what extra questions each kind
 * asks the host (custom fields) and which amenities hosts can tick. The console had no screen for this; the API
 * already stores it.
 *
 * API endpoints used (permission catalog.manage):
 *   GET   /v1/admin/catalog                          everything, hidden items included, with listing counts
 *   POST  /v1/admin/catalog/categories               add a category (or a sub-category with parentId)
 *   PATCH /v1/admin/catalog/categories/:id           change names, icon, order, shown/hidden, booking style …
 *   POST  /v1/admin/catalog/categories/:id/fields    add a custom field to a category (sub-categories inherit it)
 *   PATCH /v1/admin/catalog/fields/:id               change a custom field (its key and type stay)
 *   PUT   /v1/admin/catalog/amenities/:code          add or change an amenity
 */
import { apiRequest } from "@/lib/api/client";
import { list, num, obj, str, strOrNull } from "./parse";

export type CategoryKind = "home" | "service" | "experience" | "unit";
export type FieldType = "text" | "number" | "boolean" | "select" | "multiselect" | "date";

export interface CatalogField {
  id: string;
  key: string;
  labelEn: string;
  labelBn: string | null;
  helpText: string | null;
  type: FieldType;
  options: { value: string; labelEn: string; labelBn?: string }[];
  isRequired: boolean;
  isPublic: boolean;
  isActive: boolean;
  sort: number;
}

export interface CatalogCategory {
  id: string;
  parentId: string | null;
  kind: CategoryKind;
  code: string;
  nameEn: string;
  nameBn: string | null;
  icon: string | null;
  sort: number;
  isMultiUnit: boolean;
  isActive: boolean;
  scheduling: string;
  defaultPolicyCode: string | null;
  listingCount: number;
  fields: CatalogField[];
}

export interface CatalogAmenity {
  code: string;
  nameEn: string;
  nameBn: string | null;
  group: string;
  icon: string | null;
  sort: number;
  isActive: boolean;
  listingCount: number;
}

export interface CatalogView {
  categories: CatalogCategory[];
  amenities: CatalogAmenity[];
  amenityGroups: string[];
  policies: { code: string; nameEn: string; appliesTo: string[] }[];
}

function readField(row: unknown): CatalogField {
  const f = obj(row);
  return {
    id: str(f.id),
    key: str(f.key),
    labelEn: str(f.labelEn),
    labelBn: strOrNull(f.labelBn),
    helpText: strOrNull(f.helpText),
    type: str(f.type) as FieldType,
    options: list(f.options).map((o) => ({ value: str(obj(o).value), labelEn: str(obj(o).labelEn), ...(obj(o).labelBn ? { labelBn: str(obj(o).labelBn) } : {}) })),
    isRequired: f.isRequired === true,
    isPublic: f.isPublic !== false,
    isActive: f.isActive !== false,
    sort: num(f.sort),
  };
}

/** GET /v1/admin/catalog */
export async function catalogView(): Promise<CatalogView> {
  const body = obj(await apiRequest("/v1/admin/catalog"));
  return {
    categories: list(body.categories).map((row) => {
      const c = obj(row);
      return {
        id: str(c.id),
        parentId: strOrNull(c.parentId),
        kind: str(c.kind) as CategoryKind,
        code: str(c.code),
        nameEn: str(c.nameEn),
        nameBn: strOrNull(c.nameBn),
        icon: strOrNull(c.icon),
        sort: num(c.sort),
        isMultiUnit: c.isMultiUnit === true,
        isActive: c.isActive !== false,
        scheduling: str(c.scheduling, "nights"),
        defaultPolicyCode: strOrNull(c.defaultPolicyCode),
        listingCount: num(c.listingCount),
        fields: list(c.fields).map(readField),
      };
    }),
    amenities: list(body.amenities).map((row) => {
      const a = obj(row);
      return { code: str(a.code), nameEn: str(a.nameEn), nameBn: strOrNull(a.nameBn), group: str(a.group), icon: strOrNull(a.icon), sort: num(a.sort), isActive: a.isActive !== false, listingCount: num(a.listingCount) };
    }),
    amenityGroups: list(body.amenityGroups).filter((g): g is string => typeof g === "string"),
    policies: list(body.cancellationPolicies)
      .map(obj)
      .filter((p) => p.isActive !== false)
      .map((p) => ({ code: str(p.code), nameEn: str(p.nameEn), appliesTo: list(p.appliesTo).filter((x): x is string => typeof x === "string") })),
  };
}

export async function createCategory(body: Record<string, unknown>): Promise<void> {
  await apiRequest("/v1/admin/catalog/categories", { method: "POST", body });
}

export async function updateCategory(id: string, body: Record<string, unknown>): Promise<void> {
  await apiRequest(`/v1/admin/catalog/categories/${encodeURIComponent(id)}`, { method: "PATCH", body });
}

export async function createField(categoryId: string, body: Record<string, unknown>): Promise<void> {
  await apiRequest(`/v1/admin/catalog/categories/${encodeURIComponent(categoryId)}/fields`, { method: "POST", body });
}

export async function updateField(id: string, body: Record<string, unknown>): Promise<void> {
  await apiRequest(`/v1/admin/catalog/fields/${encodeURIComponent(id)}`, { method: "PATCH", body });
}

export async function saveAmenity(code: string, body: Record<string, unknown>): Promise<void> {
  await apiRequest(`/v1/admin/catalog/amenities/${encodeURIComponent(code)}`, { method: "PUT", body });
}
