/*
 * File: config/session.ts — names and lifetimes of the sign-in cookies.
 *
 * Why: the Stayverz API signs people in with a short-lived access token (15 minutes) and a refresh token
 * (30 days, each one works once). The web server keeps both in HttpOnly cookies, so browser JavaScript never
 * sees them, and renews the access token by itself (proxy.ts) while the refresh token is valid.
 */

/** The access token (sent to the API as "Authorization: Bearer …"). Expires with the token. */
export const SESSION_COOKIE = "stayverz_session";

/** The refresh token: renews the access token; one use each (the API gives a new one every time). */
export const REFRESH_COOKIE = "stayverz_refresh";

/** How long the refresh cookie is kept when the API does not say (the API's default is 30 days). */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** The access cookie is dropped this many seconds before the token expires, so it is renewed in time. */
export const ACCESS_EARLY_RENEW_SECONDS = 60;

/**
 * A sign-in waiting for its two-step code: the API's short-lived mfaToken (5 minutes) and the email, kept
 * between the sign-in form and the code page (/admin-verify).
 */
export const TWO_STEP_COOKIE = "stayverz_two_step";
export const TWO_STEP_MAX_AGE_SECONDS = 5 * 60;

/** A random id for this browser, sent with sign-ins so the API can list and sign out devices. Not secret. */
export const DEVICE_COOKIE = "stayverz_device";

export const LOGIN_PATH = "/login";

/** Renews an expired session (refresh token → new pair), then returns to the page the person was on. */
export const REFRESH_PATH = "/session/refresh";

/** Signs out and asks for a new sign-in (after two-step sign-in was turned on in this session). */
export const REAUTH_PATH = "/session/reauth";

/** Short-lived marker that stops a second refresh attempt in a row. */
export const SESSION_REFRESHED_COOKIE = "stayverz_session_refreshed";
