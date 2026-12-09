"use client";

import { useHostForm } from "./use-host-form";

/** Account forms (profile, notifications, team, security) on server-rendered account screens. */
export function useAccount() {
  return useHostForm();
}
