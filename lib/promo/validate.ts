import { isSafeImageSrc } from "@/lib/content/schema";
import { CONTENT_LOCALES } from "@/types/cms";
import { PROMO_AUDIENCES, type PlacementMode, type PromoBannerInput, type PromoDevice, type PromoImage, type PromoPlacementInput, type PromoState, type PromoStatus } from "@/types/promo";

/*
 * Validation shared by the console (server actions) and the mock service.
 * The backend applies the same rules (PROMO_BANNER_API_SPECIFICATION.md).
 * Field errors are keys under admin.validation.
 */

export type PromoFieldError = "required" | "tooLong" | "url" | "range" | "dateOrder" | "slug" | "image";

export type Validated<T> = { ok: true; value: T } | { ok: false; errors: Record<string, PromoFieldError> };

const KEY = /^[a-z][a-z0-9_]{2,47}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CTA = /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/i;

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function str(source: Record<string, unknown>, field: string, max: number, errors: Record<string, PromoFieldError>, required = false, path = field): string {
  const raw = source[field];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (required && !value) errors[path] = "required";
  else if (value.length > max) errors[path] = "tooLong";
  return value;
}

function int(source: Record<string, unknown>, field: string, min: number, max: number, fallback: number, errors: Record<string, PromoFieldError>): number {
  const raw = source[field];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    errors[field] = "range";
    return fallback;
  }
  return value;
}

function date(source: Record<string, unknown>, field: string, errors: Record<string, PromoFieldError>): string | null {
  const raw = source[field];
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = typeof raw === "string" ? new Date(raw) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    errors[field] = "range";
    return null;
  }
  return parsed.toISOString();
}

function image(raw: unknown, path: string, errors: Record<string, PromoFieldError>): PromoImage | null {
  if (raw === null || raw === undefined) return null;
  const source = record(raw);
  const url = typeof source.url === "string" ? source.url.trim() : "";
  if (!url || !isSafeImageSrc(url) || url.startsWith("data:")) {
    errors[path] = "image";
    return null;
  }
  const size = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 && value < 20_000 ? value : 0);
  return { mediaId: typeof source.mediaId === "string" && /^[\w.-]{1,80}$/.test(source.mediaId) ? source.mediaId : null, url, width: size(source.width), height: size(source.height) };
}

export function validateBannerInput(input: unknown): Validated<PromoBannerInput> {
  const source = record(input);
  const errors: Record<string, PromoFieldError> = {};
  const startsAt = date(source, "startsAt", errors);
  const endsAt = date(source, "endsAt", errors);
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) errors.endsAt = "dateOrder";
  const ctaLabel = str(source, "ctaLabel", 40, errors);
  const ctaUrl = str(source, "ctaUrl", 500, errors);
  if (ctaUrl && !CTA.test(ctaUrl)) errors.ctaUrl = "url";
  if (ctaLabel && !ctaUrl) errors.ctaUrl = "required";
  const location = str(source, "location", 80, errors);
  if (location && !SLUG.test(location)) errors.location = "slug";
  const campaign = str(source, "campaign", 60, errors).toLowerCase();
  if (campaign && !SLUG.test(campaign)) errors.campaign = "slug";
  const placements = Array.isArray(source.placements) ? [...new Set(source.placements.filter((item): item is string => typeof item === "string" && KEY.test(item)))].slice(0, 20) : [];
  const desktopImage = image(source.desktopImage, "desktopImage", errors);
  const value: PromoBannerInput = {
    internalName: str(source, "internalName", 120, errors, true),
    title: str(source, "title", 120, errors),
    subtitle: str(source, "subtitle", 200, errors),
    desktopImage,
    mobileImage: image(source.mobileImage, "mobileImage", errors),
    alt: str(source, "alt", 200, errors),
    ctaLabel,
    ctaUrl,
    locale: CONTENT_LOCALES.find((locale) => locale === source.locale) ?? "en",
    startsAt,
    endsAt,
    priority: int(source, "priority", 0, 100, 50, errors),
    displayOrder: int(source, "displayOrder", 0, 9999, 0, errors),
    placements,
    audience: PROMO_AUDIENCES.find((audience) => audience === source.audience) ?? "everyone",
    location,
    campaign,
  };
  // An image without alt text is decorative only when there is a visible title.
  if (desktopImage && !value.alt && !value.title) errors.alt = "required";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

/** What a banner needs before it can go live. */
export function publishProblems(banner: PromoBannerInput): PromoFieldError | null {
  if (!banner.desktopImage) return "image";
  if (!banner.placements.length) return "required";
  return null;
}

export function validatePlacementInput(input: unknown): Validated<PromoPlacementInput> {
  const source = record(input);
  const errors: Record<string, PromoFieldError> = {};
  const key = str(source, "key", 48, errors, true);
  if (key && !KEY.test(key)) errors.key = "slug";
  const devices = (["desktop", "mobile"] as const).filter((device): device is PromoDevice => Array.isArray(source.devices) && source.devices.includes(device));
  if (!devices.length) errors.devices = "required";
  const mode: PlacementMode = source.mode === "rotation" ? "rotation" : "priority";
  const value: PromoPlacementInput = {
    key,
    name: str(source, "name", 80, errors, true),
    description: str(source, "description", 300, errors),
    location: str(source, "location", 120, errors),
    devices,
    desktopWidth: int(source, "desktopWidth", 100, 4000, 1600, errors),
    desktopHeight: int(source, "desktopHeight", 50, 3000, 400, errors),
    mobileWidth: int(source, "mobileWidth", 100, 2000, 800, errors),
    mobileHeight: int(source, "mobileHeight", 50, 2000, 600, errors),
    maxActive: int(source, "maxActive", 1, 10, 1, errors),
    mode,
    rotationSeconds: int(source, "rotationSeconds", 3, 60, 6, errors),
    active: source.active !== false,
  };
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

/** The list status: stored state plus the schedule. */
export function promoStatus(state: PromoState, startsAt: string | null, endsAt: string | null, now = Date.now()): PromoStatus {
  if (state !== "published") return state;
  if (endsAt && new Date(endsAt).getTime() <= now) return "expired";
  if (startsAt && new Date(startsAt).getTime() > now) return "scheduled";
  return "published";
}

/** Formats a ratio such as 1600×400 as "4:1". */
export function aspectRatio(width: number, height: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const divisor = gcd(width, height) || 1;
  return `${width / divisor}:${height / divisor}`;
}
