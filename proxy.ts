import { NextResponse, type NextRequest } from "next/server";
import { API_PREFIX } from "@/config/api";
import { serverEnv } from "@/config/env";
import { isInArea, PROTECTED_AREAS } from "@/config/roles";
import { LOGIN_PATH, REFRESH_COOKIE, SESSION_COOKIE } from "@/config/session";
import { sessionCookies, type CookieToSet } from "@/lib/auth/session-cookies";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/i18n/config";
import { languageSettings } from "@/lib/i18n/registry";
import { getPlatformConfigForProxy } from "@/lib/api/platform-config";
import { seoPageExists } from "@/lib/api/seo";
import { isSeoLocale, SEO_LOCALES } from "@/lib/seo/locales";
import { readSeoPath } from "@/lib/seo/resolve";
import { isLocalizedPublicPath, splitLocalePrefix } from "@/lib/seo/urls";

/*
 * Every page lives under app/[lang]. Visitors never see that segment:
 * - Public SEO pages take the language from the URL: unprefixed = English,
 *   /bn/... = Bangla. Only these two (lib/seo/locales.ts): any other language
 *   prefix on a public page is a 404, even for languages Admin enabled for the
 *   application. Unknown slugs in that language get a real 404.
 * - Everything else (dashboards, sign-in) takes it from the saved preference
 *   cookie, with no prefix in the URL.
 * The rewrite happens here, before rendering, so pages stay cacheable per
 * language and <html lang> is right from the first byte.
 */

/** A path no route matches: rewriting to it renders the 404 page with a 404 status. */
const MISSING_SEGMENT = "/_missing";

function rewriteTo(request: NextRequest, locale: string, path: string, headers?: Headers): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${path === "/" ? "" : path}`;
  return headers ? NextResponse.rewrite(url, { request: { headers } }) : NextResponse.rewrite(url);
}

/*
 * Session renewal before the page renders (Stayverz API sign-in only).
 *
 * The access cookie expires a minute before its 15-minute token. When a protected page is opened with no
 * access cookie but a refresh cookie, the proxy trades the refresh token for a new pair
 * (POST /v1/auth/refresh), hands the new access token to this render (request cookie header) and stores both
 * cookies in the browser (response). A page that loads several requests at once must not spend the one-use
 * refresh token twice, so renewals are single-flight per refresh token: parallel requests wait for the same
 * answer, kept for 10 seconds. (Across several server processes the API's short reuse grace,
 * REFRESH_REUSE_GRACE_SEC, covers the race.)
 */
const renewals = new Map<string, Promise<CookieToSet[] | null>>();
const RENEWAL_MEMORY_MS = 10_000;

async function callRefresh(refreshToken: string): Promise<CookieToSet[] | null> {
  try {
    const response = await fetch(`${serverEnv.apiBaseUrl}${API_PREFIX}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const pair = (await response.json()) as { accessToken?: unknown; refreshToken?: unknown; expiresIn?: unknown; refreshTokenExpiresAt?: unknown };
    if (typeof pair.accessToken !== "string" || typeof pair.refreshToken !== "string") return null;
    return sessionCookies(
      {
        token: pair.accessToken,
        refreshToken: pair.refreshToken,
        expiresIn: typeof pair.expiresIn === "number" ? pair.expiresIn : 900,
        refreshExpiresAt: typeof pair.refreshTokenExpiresAt === "string" ? pair.refreshTokenExpiresAt : undefined,
        user: { id: "", name: "", email: "", phone: null, avatarUrl: null, role: "guest" }, // not used for cookies
      },
      serverEnv.secureCookies,
    );
  } catch {
    return null; // API down or timed out: the page then sends the person to sign in
  }
}

function renewOnce(refreshToken: string): Promise<CookieToSet[] | null> {
  let pending = renewals.get(refreshToken);
  if (!pending) {
    pending = callRefresh(refreshToken);
    renewals.set(refreshToken, pending);
    setTimeout(() => renewals.delete(refreshToken), RENEWAL_MEMORY_MS);
  }
  return pending;
}

/** The request's cookie header with the renewed cookies swapped in, for this render. */
function withCookies(request: NextRequest, cookies: CookieToSet[]): Headers {
  const jar = new Map<string, string>(request.cookies.getAll().map((c: { name: string; value: string }) => [c.name, c.value]));
  for (const c of cookies) jar.set(c.name, c.value);
  const headers = new Headers(request.headers);
  headers.set("cookie", [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; "));
  return headers;
}

function redirectTo(request: NextRequest, path: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.redirect(url, 308);
}

/**
 * Public SEO pages stream behind a prerendered shell, which commits to 200
 * before the page can call notFound(). Checking existence here gives unknown
 * slugs (or pages without content in this language) a real 404. If the lookup
 * itself fails, the page renders and handles it.
 */
async function servePublic(request: NextRequest, locale: string, path: string): Promise<NextResponse> {
  const ref = readSeoPath(path);
  if (ref === "malformed") return rewriteTo(request, locale, MISSING_SEGMENT);
  if (ref) {
    try {
      if (!(await seoPageExists(ref, locale))) return rewriteTo(request, locale, MISSING_SEGMENT);
    } catch {
      return rewriteTo(request, locale, path);
    }
  }
  return rewriteTo(request, locale, path);
}

/**
 * Optimistic check for role areas: without a session cookie, send the visitor to
 * sign in. Role checks happen on the server in each area's layout, and the
 * backend authorises every API call.
 */
async function serveApp(request: NextRequest, locale: string): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  if (!PROTECTED_AREAS.some((area) => isInArea(pathname, area))) return rewriteTo(request, locale, pathname);

  // access cookie gone (expired) but a refresh cookie left: renew before rendering
  let renewed: CookieToSet[] | null = null;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!request.cookies.has(SESSION_COOKIE) && refreshToken && serverEnv.apiBaseUrl) renewed = await renewOnce(refreshToken);

  if (!request.cookies.has(SESSION_COOKIE) && !renewed) {
    const loginUrl = new URL(LOGIN_PATH, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    if (refreshToken) loginUrl.searchParams.set("reason", "expired");
    const redirect = NextResponse.redirect(loginUrl);
    if (refreshToken) redirect.cookies.delete(REFRESH_COOKIE); // refused: don't try it again
    return redirect;
  }
  const response = rewriteTo(request, locale, pathname, renewed ? withCookies(request, renewed) : undefined);
  for (const c of renewed ?? []) response.cookies.set(c.name, c.value, c.options);
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { languages, defaultLanguage } = languageSettings(await getPlatformConfigForProxy());
  const codes = languages.map((language) => language.code);
  const { prefix, rest } = splitLocalePrefix(request.nextUrl.pathname, [...new Set<string>([...SEO_LOCALES, ...codes])]);

  // English public URLs have no prefix: /en/... is a duplicate.
  if (prefix === DEFAULT_LOCALE) return redirectTo(request, rest);

  if (prefix) {
    if (isLocalizedPublicPath(rest)) {
      return isSeoLocale(prefix) ? servePublic(request, prefix, rest) : rewriteTo(request, DEFAULT_LOCALE, MISSING_SEGMENT);
    }
    // Areas without a URL language: keep the choice as the preference instead.
    const response = redirectTo(request, rest);
    if (!codes.includes(prefix)) return response;
    response.cookies.set(LOCALE_COOKIE, prefix, { path: "/", maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: "lax" });
    return response;
  }

  if (isLocalizedPublicPath(rest)) return servePublic(request, DEFAULT_LOCALE, rest);

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  return serveApp(request, saved && codes.includes(saved) ? saved : defaultLanguage);
}

export const config = {
  // Every page path. Not: Next internals, files (anything with a dot: sitemaps,
  // robots.txt, images), the AI stream and the session refresh route handlers.
  matcher: ["/((?!_next/|ai/|session/|cms/|promo/|.*\\.).*)"],
};
