import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE } from "@/config/session";
import type { SessionUser } from "@/types/auth";
import { getUserForToken } from "./auth";

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getUserForToken(token) : null;
});
