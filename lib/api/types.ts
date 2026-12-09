export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
  method?: HttpMethod;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  authenticated?: boolean;
  /** Language for Accept-Language; authenticated calls default to the saved preference. */
  locale?: string;
  /** Use this access token instead of the session cookie (right after sign-in, before the cookie is set). */
  token?: string;
}

/** Result of a mutation that a form or optimistic UI can act on. */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };
