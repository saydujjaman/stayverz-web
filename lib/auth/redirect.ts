import { isInArea } from "@/config/roles";

const SITE_ORIGIN = "https://redirect-check.invalid";
const MAX_REDIRECT_LENGTH = 2048;

function hasUnsafeCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f || value[index] === "\\") return true;
  }
  return false;
}

function decodeFully(value: string): string | null {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (decoded === current) return decoded;
    current = decoded;
  }
  return current;
}

/**
 * Returns `candidate` only when it is an in-app path inside one of `allowedAreas`
 * (for example the signed-in user's own role area); otherwise `fallback`.
 * Rejects absolute and protocol-relative URLs, backslashes, control characters
 * (also when percent-encoded) and anything that resolves to another origin.
 */
export function safeRedirectPath(
  candidate: string | null | undefined,
  allowedAreas: readonly string[],
  fallback: string,
): string {
  if (!candidate || candidate.length > MAX_REDIRECT_LENGTH) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (hasUnsafeCharacter(candidate)) return fallback;

  const decoded = decodeFully(candidate);
  if (decoded === null || hasUnsafeCharacter(decoded) || decoded.startsWith("//")) return fallback;

  let url: URL;
  try {
    url = new URL(candidate, SITE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== SITE_ORIGIN || url.username || url.password) return fallback;
  if (!allowedAreas.some((area) => isInArea(url.pathname, area))) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
