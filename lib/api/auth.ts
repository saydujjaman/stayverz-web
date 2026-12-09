import "server-only";

import { authService, demoAccounts, demoPassword } from "@/services";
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

/** POST /auth/refresh */
export function refreshSession(token: string): Promise<AuthSession> {
  return authService().refresh(token);
}

/** Development demo sign-ins for the login page; empty unless sample mode is on. */
export function getDemoAccounts(): { role: Role; email: string }[] {
  return demoAccounts();
}

/** Shared demo password for the login page; null outside development mock sign-in. Server-rendered only. */
export function getDemoPassword(): string | null {
  return demoPassword();
}
