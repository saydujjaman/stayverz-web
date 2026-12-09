import "server-only";

import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/config/env";
import { ApiError } from "@/lib/api/errors";
import { DEMO_ACCOUNTS } from "@/mocks/auth/demo-accounts";
import { ROLES, type Role, type SessionUser } from "@/types/auth";
import type { AuthService } from "../contracts";

const TOKEN_PREFIX = "mock-session.";

function tokenFor(role: Role): string {
  return `${TOKEN_PREFIX}${role}`;
}

function userFor(token: string): SessionUser | null {
  const role = ROLES.find((item) => tokenFor(item) === token);
  return role ? DEMO_ACCOUNTS[role] : null;
}

function samePassword(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Development sign-in adapter with one demo account per role (mocks/auth).
 * Enabled only when STAYVERZ_API_MODE resolves to "mock", which production
 * builds refuse; the demo password comes from STAYVERZ_DEMO_PASSWORD.
 */
export const mockAuthService: AuthService = {
  async signIn({ email, password }) {
    const user = Object.values(DEMO_ACCOUNTS).find((account) => account.email === email);
    const expected = serverEnv.demoPassword;
    if (!user || !expected || !samePassword(password, expected)) {
      throw new ApiError("unauthorized", "That email and password don't match.", 401);
    }
    return { token: tokenFor(user.role), user };
  },

  async signOut() {},

  async currentUser(token) {
    return userFor(token);
  },

  async refresh(token) {
    const user = userFor(token);
    if (!user) throw new ApiError("unauthorized", "Your session has ended. Please sign in again.", 401);
    return { token, user };
  },
};
