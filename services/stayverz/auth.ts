import "server-only";

/*
 * File: services/stayverz/auth.ts — sign-in, two-step sign-in, session renewal and sign-out against the
 * Stayverz API.
 *
 * Why: the console's AuthService contract (services/contracts.ts) was written for a single opaque token. The
 * Stayverz API uses a pair: a 15-minute access token and a one-use refresh token, plus a second step when the
 * account has two-step sign-in on. This adapter fills the contract and adds the second step.
 *
 * API endpoints used:
 *   POST /v1/auth/login       { identifier, password, device? } → token pair, or { mfaRequired, mfaToken }
 *   POST /v1/auth/mfa/verify  { mfaToken, code | recoveryCode, device? } → token pair
 *   POST /v1/auth/refresh     { refreshToken } → new token pair (the old refresh token stops working)
 *   POST /v1/auth/logout      (bearer) → 204, signs out this device's session
 *   GET  /v1/me               (bearer) → the person (services/stayverz/me.ts)
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError, TwoStepRequired } from "@/lib/api/errors";
import type { AuthSession, Credentials, SessionUser } from "@/types/auth";
import type { AuthService } from "../contracts";
import { fetchMe, sessionUserOf } from "./me";
import { num, obj, str } from "./parse";

/** The token pair the API returns from login, mfa/verify and refresh. */
interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshTokenExpiresAt: string;
}

function readPair(payload: unknown): TokenPair {
  const body = obj(payload);
  const pair = {
    accessToken: str(body.accessToken),
    refreshToken: str(body.refreshToken),
    expiresIn: num(body.expiresIn, 900),
    refreshTokenExpiresAt: str(body.refreshTokenExpiresAt),
  };
  if (!pair.accessToken || !pair.refreshToken) throw new ApiError("server", "", 500);
  return pair;
}

/** Reads the person with the new access token and builds the session the cookies are made from. */
async function sessionFrom(pair: TokenPair): Promise<AuthSession> {
  const me = await fetchMe(pair.accessToken);
  if (!me) throw new ApiError("unauthorized", "", 401);
  return {
    token: pair.accessToken,
    user: sessionUserOf(me),
    refreshToken: pair.refreshToken,
    expiresIn: pair.expiresIn,
    refreshExpiresAt: pair.refreshTokenExpiresAt || undefined,
  };
}

export const stayverzAuthService: AuthService = {
  /**
   * Password sign-in. Throws TwoStepRequired (with the 5-minute mfaToken) when the account has two-step
   * sign-in on; the sign-in action then asks for the code. Wrong password → ApiError 401 with the API's text.
   */
  async signIn({ email, password, device }: Credentials): Promise<AuthSession> {
    const payload = await apiRequest("/v1/auth/login", {
      method: "POST",
      authenticated: false,
      body: { identifier: email, password, ...(device ? { device } : {}) },
    });
    const body = obj(payload);
    if (body.mfaRequired === true) throw new TwoStepRequired(str(body.mfaToken));
    return sessionFrom(readPair(payload));
  },

  /** Signs out this device on the API (its refresh tokens stop working). The cookies are cleared by the caller. */
  async signOut(): Promise<void> {
    await apiRequest("/v1/auth/logout", { method: "POST" });
  },

  /** The person for an access token, or null when the API does not accept it. */
  async currentUser(token: string): Promise<SessionUser | null> {
    const me = await fetchMe(token);
    return me ? sessionUserOf(me) : null;
  },

  /** Renews with the REFRESH token (not the access token). Fails with `unauthorized` when it was used or expired. */
  async refresh(refreshToken: string): Promise<AuthSession> {
    const payload = await apiRequest("/v1/auth/refresh", { method: "POST", authenticated: false, body: { refreshToken } });
    return sessionFrom(readPair(payload));
  },
};

/**
 * Second step of sign-in: the 6-digit authenticator code, or a recovery code (e.g. ABCD-EFGH; the API ignores
 * case and the dash). Wrong code → ApiError with apiCode MFA_CODE_INVALID; too late → MFA_TOKEN_INVALID.
 */
export async function finishTwoStep(mfaToken: string, code: string, device?: Credentials["device"]): Promise<AuthSession> {
  const isTotp = /^\d{6}$/.test(code);
  const payload = await apiRequest("/v1/auth/mfa/verify", {
    method: "POST",
    authenticated: false,
    body: { mfaToken, ...(isTotp ? { code } : { recoveryCode: code.toLowerCase() }), ...(device ? { device } : {}) },
  });
  return sessionFrom(readPair(payload));
}
