/**
 * Semantic theme tokens. Defaults are the Figma design-system values and match
 * the `--sv-*` variables in app/globals.css. The server theme may override any
 * of them; nothing else is themeable.
 */
export const THEME_DEFAULTS = {
  primary: "#cc4a17",
  "primary-hover": "#a8380f",
  "primary-bright": "#ec5a24",
  "primary-tint": "#fdeee8",
  "primary-foreground": "#ffffff",
  secondary: "#f6f7f8",
  "secondary-foreground": "#171717",
  accent: "#0e7c79",
  "accent-hover": "#0a5f5d",
  "accent-tint": "#e7f4f3",
  "accent-foreground": "#ffffff",
  background: "#ffffff",
  surface: "#ffffff",
  "surface-subtle": "#f6f7f8",
  "text-primary": "#171717",
  "text-secondary": "#33383b",
  "text-subtle": "#6b7177",
  "text-disabled": "#a6abb0",
  "logo-ink": "#333333",
  border: "#e6e8ea",
  "border-strong": "#d9dce0",
  success: "#217a52",
  "success-bright": "#2e9e6b",
  "success-tint": "#e8f5ee",
  warning: "#a8620a",
  "warning-tint": "#fdf3e1",
  error: "#c93a3a",
  "error-tint": "#fbebeb",
  info: "#0e7c79",
  "info-tint": "#e7f4f3",
  star: "#f5a623",
} as const;

export type ThemeToken = keyof typeof THEME_DEFAULTS;
export type ThemeTokens = Record<ThemeToken, string>;

export const THEME_TOKENS = Object.keys(THEME_DEFAULTS).filter(isThemeToken);

export function isThemeToken(value: string): value is ThemeToken {
  return value in THEME_DEFAULTS;
}

/** Pairs that carry text, checked for contrast when a theme is applied. */
export const CONTRAST_PAIRS: readonly { text: ThemeToken; background: ThemeToken; minimum: number }[] = [
  { text: "primary-foreground", background: "primary", minimum: 4.5 },
  { text: "primary-foreground", background: "primary-hover", minimum: 4.5 },
  { text: "accent-foreground", background: "accent", minimum: 4.5 },
  { text: "secondary-foreground", background: "secondary", minimum: 4.5 },
  { text: "text-primary", background: "background", minimum: 4.5 },
  { text: "text-secondary", background: "surface", minimum: 4.5 },
  { text: "text-subtle", background: "surface", minimum: 4.5 },
  { text: "primary", background: "surface", minimum: 4.5 },
  { text: "error", background: "surface", minimum: 4.5 },
];
