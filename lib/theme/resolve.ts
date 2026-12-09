import { contrastRatio, normalizeHex } from "./color";
import { CONTRAST_PAIRS, isThemeToken, THEME_DEFAULTS, THEME_TOKENS, type ThemeToken, type ThemeTokens } from "./tokens";

export interface ContrastIssue {
  text: ThemeToken;
  background: ThemeToken;
  ratio: number;
  minimum: number;
}

export interface ResolvedTheme {
  tokens: ThemeTokens;
  /** Tokens that differ from the defaults: the only ones written into the page. */
  overrides: Partial<ThemeTokens>;
  /** Server values that were not hex colors or not known tokens. */
  rejected: string[];
  contrastIssues: ContrastIssue[];
}

export function checkContrast(tokens: ThemeTokens): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const pair of CONTRAST_PAIRS) {
    const ratio = contrastRatio(tokens[pair.text], tokens[pair.background]);
    if (ratio !== null && ratio < pair.minimum) issues.push({ ...pair, ratio: Math.round(ratio * 100) / 100 });
  }
  return issues;
}

/**
 * Applies server theme values over the defaults. Unknown names and invalid
 * colors are dropped; a theme whose overrides break text contrast is not
 * applied at all, so the page never becomes unreadable.
 */
export function resolveTheme(input: Record<string, string> | null | undefined): ResolvedTheme {
  const tokens: ThemeTokens = { ...THEME_DEFAULTS };
  const overrides: Partial<ThemeTokens> = {};
  const rejected: string[] = [];
  for (const [name, value] of Object.entries(input ?? {})) {
    const color = normalizeHex(value);
    if (!isThemeToken(name) || !color) {
      rejected.push(name);
      continue;
    }
    tokens[name] = color;
    if (color !== THEME_DEFAULTS[name]) overrides[name] = color;
  }
  const contrastIssues = checkContrast(tokens);
  if (contrastIssues.length > 0) return { tokens: { ...THEME_DEFAULTS }, overrides: {}, rejected, contrastIssues };
  return { tokens, overrides, rejected, contrastIssues };
}

/** The `:root` rule for the overrides, or an empty string when the theme is the default. */
export function themeCss(overrides: Partial<ThemeTokens>): string {
  const declarations = THEME_TOKENS.flatMap((token) => {
    const value = overrides[token];
    return value ? [`--sv-${token}:${value}`] : [];
  });
  return declarations.length > 0 ? `:root{${declarations.join(";")}}` : "";
}
