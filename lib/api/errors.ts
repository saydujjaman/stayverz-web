import type { MessageKey, Translate } from "@/lib/i18n/translate";

export type ApiErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "rate_limited"
  | "server"
  | "network"
  | "timeout"
  | "not_configured";

export interface FieldErrors {
  [field: string]: string;
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly fieldErrors: FieldErrors;

  /**
   * `message` is the backend's text (already in the user's language, from
   * Accept-Language). Errors the frontend creates itself leave it empty and
   * are translated by code (`errors.<code>` in the dictionaries).
   */
  constructor(code: ApiErrorCode, message = "", status = 0, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function codeForStatus(status: number): ApiErrorCode {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 400 || status === 422) return "validation";
  if (status === 429) return "rate_limited";
  return "server";
}

/** A message that is safe to show to the user for any thrown value, in the user's language. */
export function userMessageFor(error: unknown, t: Translate): string {
  if (isApiError(error)) return error.message || t(codeMessageKey(error.code));
  return t("errors.server");
}

export function codeMessageKey(code: ApiErrorCode): MessageKey {
  return `errors.${code}`;
}
