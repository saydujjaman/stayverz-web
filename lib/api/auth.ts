import "server-only";

/*
 * File: lib/api/auth.ts — sign-in functions for pages and actions (they never import services directly).
 *
 * With STAYVERZ_API_MODE=api these reach the Stayverz API (services/stayverz/auth.ts):
 *   POST /v1/auth/login, POST /v1/auth/mfa/verify, POST /v1/auth/refresh, POST /v1/auth/logout, GET /v1/me.
 * With sample data they use the demo accounts (services/mock/auth.ts).
 */
import { serverEnv } from "@/config/env";
import { ApiError } from "@/lib/api/errors";
import { authService, demoAccounts, demoPassword } from "@/services";
import { finishTwoStep } from "@/services/stayverz/auth";
import type { AuthSession, Credentials, Role, SessionUser } from "@/types/auth";

/** POST /auth/login */
export function login(credentials: Credentials): Promise<AuthSession> {
  return authService().signIn(credentials);
}

/** POST /auth/logout */
export function logout(): Promise<void> {
  return authService().signOut();
}

/** GET /auth/me for a given session token; null when the token is not valid. */
export function getUserForToken(token: string): Promise<SessionUser | null> {
  return authService().currentUser(token);
}

/** POST /v1/auth/refresh with the refresh token (sample data: the session token). */
export function refreshSession(token: string): Promise<AuthSession> {
  return authService().refresh(token);
}

/** POST /v1/auth/mfa/verify: the second step of a sign-in that answered "two-step code needed". */
export function finishTwoStepSignIn(mfaToken: string, code: string, device?: Credentials["device"]): Promise<AuthSession> {
  if (serverEnv.authMode !== "api") return Promise.reject(new ApiError("not_configured"));
  return finishTwoStep(mfaToken, code, device);
}

/** Development demo sign-ins for the login page; empty unless sample mode is on. */
export function getDemoAccounts(): { role: Role; email: string }[] {
  return demoAccounts();
}

/** Shared demo password for the login page; null outside development mock sign-in. Server-rendered only. */
export function getDemoPassword(): string | null {
  return demoPassword();
}
