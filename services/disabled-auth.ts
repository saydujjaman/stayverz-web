import "server-only";

import { ApiError } from "@/lib/api/errors";
import type { AuthService } from "./contracts";

/** Used when the auth configuration is invalid: every sign-in is refused and no session is recognised. */
export const disabledAuthService: AuthService = {
  async signIn() {
    throw new ApiError("not_configured", "Sign-in is unavailable right now. Please try again later.", 503);
  },
  async signOut() {},
  async currentUser() {
    return null;
  },
  async refresh() {
    throw new ApiError("unauthorized", "Your session has ended. Please sign in again.", 401);
  },
};
