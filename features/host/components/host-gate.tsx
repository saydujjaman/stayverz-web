import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";

export async function HostGate({ children }: { children: ReactNode }) {
  await requireRole("host");
  return children;
}
