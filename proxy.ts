import { NextResponse, type NextRequest } from "next/server";
import { isInArea, PROTECTED_AREAS } from "@/config/roles";
import { LOGIN_PATH, SESSION_COOKIE } from "@/config/session";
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

function rewriteTo(request: NextRequest, locale: string, path: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${path === "/" ? "" : path}`;
  return NextResponse.rewrite(url);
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
function serveApp(request: NextRequest, locale: string): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (!PROTECTED_AREAS.some((area) => isInArea(pathname, area))) return rewriteTo(request, locale, pathname);
  if (!request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL(LOGIN_PATH, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }
  const response = rewriteTo(request, locale, pathname);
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
