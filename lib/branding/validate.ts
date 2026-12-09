import { normalizeHex } from "@/lib/theme/color";
import { BRAND_ASSET_SLOTS, type BrandAssetSlot, type BrandIdentity } from "@/types/branding";

/** Field errors are keys under admin.validation. */
export type BrandFieldError = "required" | "tooLong" | "color";

export type ValidatedIdentity = { ok: true; value: BrandIdentity } | { ok: false; errors: Partial<Record<keyof BrandIdentity, BrandFieldError>> };

const CONTROL = /[\u0000-\u001f\u007f<>]/g;

export function validateIdentity(input: unknown): ValidatedIdentity {
  const source = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const errors: Partial<Record<keyof BrandIdentity, BrandFieldError>> = {};
  const text = (field: "displayName" | "shortName", max: number, required: boolean) => {
    const raw = typeof source[field] === "string" ? (source[field] as string).replace(CONTROL, "").trim() : "";
    if (required && !raw) errors[field] = "required";
    else if (raw.length > max) errors[field] = "tooLong";
    return raw;
  };
  const color = (field: "primaryColor" | "secondaryColor" | "accentColor") => {
    const value = typeof source[field] === "string" ? normalizeHex(source[field] as string) : null;
    if (!value) errors[field] = "color";
    return value ?? "";
  };
  const value: BrandIdentity = { displayName: text("displayName", 40, true), shortName: text("shortName", 12, false), primaryColor: color("primaryColor"), secondaryColor: color("secondaryColor"), accentColor: color("accentColor") };
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function isBrandSlot(value: unknown): value is BrandAssetSlot {
  return typeof value === "string" && BRAND_ASSET_SLOTS.some((slot) => slot === value);
}
