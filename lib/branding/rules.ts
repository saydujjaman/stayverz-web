import { contrastRatio, normalizeHex } from "@/lib/theme/color";
import { THEME_DEFAULTS } from "@/lib/theme/tokens";
import { BRAND_ASSET_SLOTS, type BrandAssetRule, type BrandAssetSlot, type BrandConfig, type BrandIdentity, type PublicBranding } from "@/types/branding";

/*
 * Branding rules shared by the console, the mock service and the backend
 * contract (docs/backend/admin_doc_4/BRANDING_MEDIA_SECURITY.md).
 */

const KB = 1024;
const VECTOR = ["image/svg+xml", "image/png", "image/webp"] as const;

export const BRAND_ASSET_RULES: Record<BrandAssetSlot, BrandAssetRule> = {
  logo: { slot: "logo", mimeTypes: VECTOR, maxBytes: 512 * KB, minWidth: 120, minHeight: 24, square: false, recommended: "500×112 or SVG", fallback: "/brand/stayverz-logo.svg" },
  logo_reversed: { slot: "logo_reversed", mimeTypes: VECTOR, maxBytes: 512 * KB, minWidth: 120, minHeight: 24, square: false, recommended: "500×112 or SVG", fallback: "/brand/stayverz-logo-reversed.svg" },
  logo_compact: { slot: "logo_compact", mimeTypes: VECTOR, maxBytes: 256 * KB, minWidth: 64, minHeight: 64, square: true, recommended: "256×256 or SVG", fallback: "/brand/stayverz-mark.svg" },
  favicon: { slot: "favicon", mimeTypes: ["image/svg+xml", "image/png"], maxBytes: 128 * KB, minWidth: 32, minHeight: 32, square: true, recommended: "SVG, or 64×64 PNG", fallback: "/brand/stayverz-mark.svg" },
  pwa_icon: { slot: "pwa_icon", mimeTypes: ["image/png"], maxBytes: 512 * KB, minWidth: 512, minHeight: 512, square: true, recommended: "512×512 PNG", fallback: "/brand/stayverz-icon-512.png" },
  app_icon: { slot: "app_icon", mimeTypes: ["image/png"], maxBytes: 1024 * KB, minWidth: 1024, minHeight: 1024, square: true, recommended: "1024×1024 PNG", fallback: "/brand/stayverz-app-icon-1024.png" },
  splash_logo: { slot: "splash_logo", mimeTypes: VECTOR, maxBytes: 512 * KB, minWidth: 256, minHeight: 64, square: false, recommended: "SVG, or 1024 px wide", fallback: "/brand/stayverz-logo.svg" },
  og_logo: { slot: "og_logo", mimeTypes: ["image/png", "image/webp"], maxBytes: 1024 * KB, minWidth: 1200, minHeight: 630, square: false, recommended: "1200×630 PNG", fallback: "/brand/stayverz-og.png" },
  email_logo: { slot: "email_logo", mimeTypes: ["image/png"], maxBytes: 200 * KB, minWidth: 200, minHeight: 40, square: false, recommended: "500×112 PNG (no SVG: email clients block it)", fallback: "/brand/stayverz-email-logo.png" },
};

/** The Stayverz identity from the Figma design system. */
export const BRAND_DEFAULT_IDENTITY: BrandIdentity = {
  displayName: "Stayverz",
  shortName: "Stayverz",
  primaryColor: THEME_DEFAULTS.primary,
  secondaryColor: THEME_DEFAULTS.secondary,
  accentColor: THEME_DEFAULTS.accent,
};

export function defaultBrandConfig(): BrandConfig {
  return { identity: { ...BRAND_DEFAULT_IDENTITY }, assets: Object.fromEntries(BRAND_ASSET_SLOTS.map((slot) => [slot, null])) as BrandConfig["assets"] };
}

export type BrandContrastCheck = "onPrimary" | "primaryOnWhite" | "onAccent" | "onSecondary";

export interface BrandContrastResult {
  check: BrandContrastCheck;
  ratio: number;
  minimum: number;
  ok: boolean;
}

/**
 * Text-contrast checks for the brand colours, using the same pairs the theme
 * resolver enforces (lib/theme/tokens.ts): white text on primary and accent
 * buttons, primary links on white, dark text on the secondary surface.
 * Publishing is refused while any check fails.
 */
export function brandContrast(identity: Pick<BrandIdentity, "primaryColor" | "secondaryColor" | "accentColor">): BrandContrastResult[] {
  const pairs: [BrandContrastCheck, string, string][] = [
    ["onPrimary", THEME_DEFAULTS["primary-foreground"], identity.primaryColor],
    ["primaryOnWhite", identity.primaryColor, THEME_DEFAULTS.surface],
    ["onAccent", THEME_DEFAULTS["accent-foreground"], identity.accentColor],
    ["onSecondary", THEME_DEFAULTS["secondary-foreground"], identity.secondaryColor],
  ];
  return pairs.map(([check, text, background]) => {
    const ratio = contrastRatio(text, background) ?? 0;
    return { check, ratio: Math.round(ratio * 100) / 100, minimum: 4.5, ok: ratio >= 4.5 };
  });
}

/** Theme token overrides produced by the published brand colours (hover shades are derived). */
export function brandThemeTokens(colors: { primary: string; secondary: string; accent: string }): Record<string, string> {
  const tokens: Record<string, string> = {};
  const primary = normalizeHex(colors.primary);
  const secondary = normalizeHex(colors.secondary);
  const accent = normalizeHex(colors.accent);
  if (primary && primary !== THEME_DEFAULTS.primary) {
    tokens.primary = primary;
    tokens["primary-hover"] = shade(primary, 0.18);
    tokens["primary-bright"] = shade(primary, -0.15);
    tokens["primary-tint"] = tint(primary, 0.9);
  }
  if (secondary && secondary !== THEME_DEFAULTS.secondary) tokens.secondary = secondary;
  if (accent && accent !== THEME_DEFAULTS.accent) {
    tokens.accent = accent;
    tokens["accent-hover"] = shade(accent, 0.2);
    tokens["accent-tint"] = tint(accent, 0.9);
    tokens.info = accent;
    tokens["info-tint"] = tint(accent, 0.9);
  }
  return tokens;
}

function mix(hex: string, target: number, amount: number): string {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  return `#${channels.map((value) => Math.round(value + (target - value) * amount).toString(16).padStart(2, "0")).join("")}`;
}

/** Darker (amount > 0) or lighter (amount < 0) version of a colour. */
function shade(hex: string, amount: number): string {
  return amount >= 0 ? mix(hex, 0, amount) : mix(hex, 255, -amount);
}

function tint(hex: string, amount: number): string {
  return mix(hex, 255, amount);
}

/** Published config + defaults → what every consumer reads. */
export function resolveBranding(config: BrandConfig, revision: number, updatedAt: string | null): PublicBranding {
  const url = (slot: BrandAssetSlot) => config.assets[slot]?.url ?? BRAND_ASSET_RULES[slot].fallback;
  const favicon = config.assets.favicon;
  const og = config.assets.og_logo;
  const email = config.assets.email_logo;
  const { identity } = config;
  return {
    revision,
    displayName: identity.displayName,
    shortName: identity.shortName || identity.displayName,
    colors: { primary: identity.primaryColor, secondary: identity.secondaryColor, accent: identity.accentColor },
    logo: url("logo"),
    logoReversed: url("logo_reversed"),
    logoCompact: url("logo_compact"),
    favicon: { url: url("favicon"), mimeType: favicon?.mimeType ?? "image/svg+xml" },
    pwaIcon: { url: url("pwa_icon"), size: config.assets.pwa_icon?.width ?? 512 },
    appIcon: { url: url("app_icon"), size: config.assets.app_icon?.width ?? 1024 },
    splashLogo: url("splash_logo"),
    ogImage: { url: url("og_logo"), width: og?.width ?? 1200, height: og?.height ?? 630 },
    email: { logo: url("email_logo"), logoWidth: email?.width ?? 250, logoHeight: email?.height ?? 56, primaryColor: identity.primaryColor, displayName: identity.displayName },
    updatedAt,
  };
}

/** Field paths that differ between two configs. */
export function brandChanges(before: BrandConfig, after: BrandConfig): string[] {
  const changes: string[] = [];
  for (const key of Object.keys(after.identity) as (keyof BrandIdentity)[]) if (before.identity[key] !== after.identity[key]) changes.push(`identity.${key}`);
  for (const slot of BRAND_ASSET_SLOTS) if ((before.assets[slot]?.id ?? null) !== (after.assets[slot]?.id ?? null)) changes.push(`assets.${slot}`);
  return changes;
}
