import "server-only";

import { brandThemeTokens } from "@/lib/branding/rules";
import { resolveTheme, type ResolvedTheme } from "@/lib/theme/resolve";
import { getBranding } from "./branding";
import { getPlatformConfig } from "./platform-config";

/**
 * The server theme over the Figma defaults, validated (lib/theme/resolve.ts).
 * Published brand colours (Branding & Identity) win over the platform theme.
 */
export async function getTheme(): Promise<ResolvedTheme> {
  const [config, branding] = await Promise.all([getPlatformConfig(), getBranding()]);
  return resolveTheme({ ...config.theme.tokens, ...brandThemeTokens(branding.colors) });
}
