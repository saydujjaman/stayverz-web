import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/types/auth";

/** Keeps a role area to its own role; anyone else is sent to their own home. */
export async function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  await requireRole(role);
  return children;
}
