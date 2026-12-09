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

/** Reads `errors: [{ field, message }]` from the error envelope into a field → message map. */
function readFieldErrors(value: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!Array.isArray(value)) return result;
  for (const item of value) {
    if (isRecord(item) && typeof item.field === "string" && typeof item.message === "string" && !(item.field in result)) {
      result[item.field] = item.message;
    }
  }
  return result;
}

function toApiError(status: number, payload: unknown): ApiError {
  const code = codeForStatus(status);
  const body = isRecord(payload) ? payload : null;
  const message = body && typeof body.message === "string" ? body.message : "";
  return new ApiError(code, message, status, readFieldErrors(body?.errors));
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
 * The one place the frontend talks HTTP to the Node.js API. Runs on the server
 * only and forwards the user's session token as a bearer token. Public requests
 * (`authenticated: false`) never read cookies, so they can be cached.
 */
async function send(path: string, options: RequestOptions, accept: string): Promise<Response> {
  // Read the session first: it marks authenticated renders as request-time, so builds never call the API.
  const cookieStore = options.authenticated === false ? null : await cookies();
  const token = cookieStore?.get(SESSION_COOKIE)?.value ?? null;
  if (!serverEnv.apiBaseUrl) {
    throw new ApiError("not_configured");
  }

  // The backend answers in this language (messages, content). Public calls pass it explicitly.
  const language = options.locale ?? cookieStore?.get(LOCALE_COOKIE)?.value ?? DEFAULT_LOCALE;
  const headers = new Headers({ Accept: accept, "Accept-Language": language });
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
 * Calls a JSON endpoint. Bodies use the `ApiResponse` envelope (types/api);
 * this returns its `data` as `unknown`, and callers narrow it with a parser.
 * Failures (401, 403, 404, 422, 429, 500, timeouts and network errors) are
 * thrown as `ApiError`.
 */
export async function apiRequest(path: string, options: RequestOptions = {}): Promise<unknown> {
  const response = await send(path, options, "application/json");
  const payload = await readJson(response);
  if (!response.ok) throw toApiError(response.status, payload);
  if (!isRecord(payload) || payload.success !== true || !("data" in payload)) {
    throw toApiError(isRecord(payload) && payload.success === false ? 422 : 500, payload);
  }
  return payload.data;
}

/** Calls a streaming endpoint (`text/event-stream`) and returns its body unread. */
export async function apiStream(path: string, options: RequestOptions = {}): Promise<ReadableStream<Uint8Array>> {
  const response = await send(path, options, "text/event-stream");
  if (!response.ok) throw toApiError(response.status, await readJson(response));
  if (!response.body) throw new ApiError("server", "", response.status);
  return response.body;
}
