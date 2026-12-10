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
   * The Stayverz API's own error code (problem+json `code`), e.g. MFA_CODE_INVALID, MFA_REQUIRED. Empty for
   * errors the frontend creates itself. Pages check this, never the message text.
   */
  readonly apiCode: string;

  /**
   * `message` is the backend's text (already in the user's language, from
   * Accept-Language). Errors the frontend creates itself leave it empty and
   * are translated by code (`errors.<code>` in the dictionaries).
   */
  constructor(code: ApiErrorCode, message = "", status = 0, fieldErrors: FieldErrors = {}, apiCode = "") {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.apiCode = apiCode;
  }
}

/**
 * Sign-in needs the two-step code: the password was right and the API answered { mfaRequired, mfaToken }.
 * The sign-in action keeps the token in a short HttpOnly cookie and opens the code page (/admin-verify).
 */
export class TwoStepRequired extends Error {
  readonly mfaToken: string;

  constructor(mfaToken: string) {
    super("two_step_required");
    this.name = "TwoStepRequired";
    this.mfaToken = mfaToken;
  }
}

export function isTwoStepRequired(error: unknown): error is TwoStepRequired {
  return error instanceof TwoStepRequired;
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

/**
 * Messages for refusals the web app makes itself (an ApiError with an apiCode and no text), e.g. when an action
 * is not on the Stayverz API yet. API errors bring their own text in the reader's language.
 */
const LOCAL_CODES: Record<string, MessageKey> = {
  NO_PENDING_CHECK: "admin.users.noPendingCheck",
  UNVERIFY_NOT_AVAILABLE: "admin.users.unverifyLater",
  COHOSTS_NOT_AVAILABLE: "admin.users.coHostsLater",
  NO_DOCUMENTS: "admin.users.noDocuments",
  LISTING_STATUS_NOT_AVAILABLE: "admin.listings.statusLater",
  LISTING_EDIT_NOT_AVAILABLE: "admin.listings.editLater",
  BOOKING_ACTION_NOT_AVAILABLE: "admin.bookings.actionLater",
};

/** A message that is safe to show to the user for any thrown value, in the user's language. */
export function userMessageFor(error: unknown, t: Translate): string {
  if (isApiError(error) && !error.message && LOCAL_CODES[error.apiCode]) return t(LOCAL_CODES[error.apiCode]!);
  if (isApiError(error)) return error.message || t(codeMessageKey(error.code));
  return t("errors.server");
}

export function codeMessageKey(code: ApiErrorCode): MessageKey {
  return `errors.${code}`;
}
