export const SESSION_COOKIE = "stayverz_session";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const LOGIN_PATH = "/login";

/** Renews an expired session through `POST /auth/refresh`, then returns to the user's area. */
export const REFRESH_PATH = "/session/refresh";

/** Short-lived marker that stops a second refresh attempt in a row. */
export const SESSION_REFRESHED_COOKIE = "stayverz_session_refreshed";
