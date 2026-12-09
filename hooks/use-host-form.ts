"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { submitPageFormAction } from "@/features/pages/actions";
import { useAction } from "./use-action";

/**
 * Submits a backend-described form (POST /host/forms/:formId) and refreshes the
 * server-rendered screen so it shows the saved state.
 */
export function useHostForm() {
  const router = useRouter();
  const action = useAction(submitPageFormAction);
  const { run } = action;
  const submit = useCallback(
    async (formId: string, intent: string, values: Record<string, string | string[]>) => {
      const result = await run(formId, intent, values);
      if (result.ok) router.refresh();
      return result;
    },
    [router, run],
  );
  return { ...action, submit };
}
