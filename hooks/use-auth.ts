"use client";

import { useTransition } from "react";
import { signOut as signOutAction } from "@/features/auth/actions";

/** Client-side auth actions. The session itself lives in an HttpOnly cookie that browser code cannot read. */
export function useAuth() {
  const [pending, startTransition] = useTransition();
  const signOut = () => startTransition(() => signOutAction());
  return { signOut, signingOut: pending };
}
