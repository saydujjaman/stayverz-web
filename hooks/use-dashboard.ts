"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

/** Re-fetches the server-rendered Today screen without a full reload. */
export function useDashboard() {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const refresh = useCallback(() => startTransition(() => router.refresh()), [router]);
  return { refresh, refreshing };
}
