/*
 * File: lib/api/client.ts — the one place the web server talks HTTP to the Stayverz API.
 *
 * Why: every live screen goes through here, so the API's conventions are handled once:
 *   - routes start with /v1 (config/api.ts), bodies are plain JSON (no { success, data } envelope);
 *   - 204 No Content means "done, nothing to return" and comes back as null;
 *   - errors are RFC 9457 problem+json: { type, title, status, detail, code, errors: [{ field, messages }] }.
 *     They are thrown as ApiError with the HTTP status mapped to a frontend code, the API's own code kept in
 *     `apiCode` (e.g. MFA_REQUIRED) and the first message per field in `fieldErrors`;
 *   - the signed-in person's access token (HttpOnly cookie) is sent as "Authorization: Bearer …".
 * Runs on the server only. Money stays in paisa here; adapters (services/stayverz/) turn it into taka.
 */
import "server-only";

import { cookies } from "next/headers";
import { serverEnv } from "@/config/env";
import { SESSION_COOKIE } from "@/config/session";
import { DEFAULT_LOCALE, LOCALE_COOKIE } from "@/i18n/config";
import { ApiError, codeForStatus } from "./errors";
import type { RequestOptions } from "./types";

function buildUrl(path: string, query: RequestOptions["query"]): string {
  const base = serverEnv.apiBaseUrl.replace(/\/+$/, "");
  const url = new URL(`${base}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Reads the problem+json `errors` list into a field → first message map. The Stayverz API sends
 * `{ field, messages: [..] }`; a single `message` string is accepted too.
 */
function readFieldErrors(value: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!Array.isArray(value)) return result;
  for (const item of value) {
    if (!isRecord(item) || typeof item.field !== "string" || item.field in result) continue;
    const first = Array.isArray(item.messages) ? item.messages.find((m) => typeof m === "string") : item.message;
    if (typeof first === "string") result[item.field] = first;
  }
  return result;
}

/** Turns an error response (problem+json, or anything else) into an ApiError. */
export function toApiError(status: number, payload: unknown): ApiError {
  const code = codeForStatus(status);
  const body = isRecord(payload) ? payload : null;
  // problem+json puts the readable text in `detail`; `message` is accepted for older shapes.
  const message = body && typeof body.detail === "string" ? body.detail : body && typeof body.message === "string" ? body.message : "";
  const apiCode = body && typeof body.code === "string" ? body.code : "";
  return new ApiError(code, message, status, readFieldErrors(body?.errors), apiCode);
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return null;
  }
}

/** Requests that take longer than this fail with `timeout` (streams: time to first byte). */
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Sends one request. Forwards the person's access token as a bearer token unless `authenticated: false`
 * (public calls never read cookies, so they can be cached). A token passed in `options.token` wins over the
 * cookie: sign-in uses it right after the API hands out a new token, before the cookie reaches the browser.
 */
async function send(path: string, options: RequestOptions, accept: string): Promise<Response> {
  // Read the session first: it marks authenticated renders as request-time, so builds never call the API.
  const cookieStore = options.authenticated === false ? null : await cookies();
  const token = options.token ?? cookieStore?.get(SESSION_COOKIE)?.value ?? null;
  if (!serverEnv.apiBaseUrl) {
    throw new ApiError("not_configured");
  }

  // The backend answers in this language (messages, content). Public calls pass it explicitly.
  const language = options.locale ?? cookieStore?.get(LOCALE_COOKIE)?.value ?? DEFAULT_LOCALE;
  const headers = new Headers({ Accept: `${accept}, application/problem+json`, "Accept-Language": language });
  const isForm = options.body instanceof FormData;
  if (options.body !== undefined && !isForm) headers.set("Content-Type", "application/json");

  if (options.authenticated !== false) {
    if (!token) throw new ApiError("unauthorized", "", 401);
    headers.set("Authorization", `Bearer ${token}`);
  }

  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body instanceof FormData ? options.body : options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
      cache: "no-store",
    });
  } catch {
    if (timeout.aborted) throw new ApiError("timeout");
    throw new ApiError("network");
  }
}

/**
 * Calls a JSON endpoint and returns its body as `unknown` (null for 204 or an empty body); callers narrow it
 * with a parser (services/stayverz/parse.ts). Failures (400, 401, 403, 404, 409, 422, 429, 5xx, timeouts and
 * network errors) are thrown as ApiError.
 */
export async function apiRequest(path: string, options: RequestOptions = {}): Promise<unknown> {
  const response = await send(path, options, "application/json");
  if (response.status === 204) return null;
  const payload = await readJson(response);
  if (!response.ok) throw toApiError(response.status, payload);
  return payload;
}

/** Calls a streaming endpoint (`text/event-stream`) and returns its body unread. */
export async function apiStream(path: string, options: RequestOptions = {}): Promise<ReadableStream<Uint8Array>> {
  const response = await send(path, options, "text/event-stream");
  if (!response.ok) throw toApiError(response.status, await readJson(response));
  if (!response.body) throw new ApiError("server", "", response.status);
  return response.body;
}
