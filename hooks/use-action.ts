"use client";

import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/api/types";

export interface ActionState<T> {
  data: T | null;
  error: string | null;
  fieldErrors: Record<string, string>;
  pending: boolean;
}

/**
 * Runs a server action that returns `ActionResult`, tracking pending, data and
 * errors. Server actions are the transport: they call lib/api on the server.
 */
export function useAction<Args extends unknown[], T>(action: (...args: Args) => Promise<ActionResult<T>>) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<Omit<ActionState<T>, "pending">>({ data: null, error: null, fieldErrors: {} });

  const run = useCallback(
    (...args: Args) =>
      new Promise<ActionResult<T>>((resolve) => {
        startTransition(async () => {
          const outcome = await action(...args);
          setResult(outcome.ok ? { data: outcome.data, error: null, fieldErrors: {} } : { data: null, error: outcome.message, fieldErrors: outcome.fieldErrors ?? {} });
          resolve(outcome);
        });
      }),
    [action],
  );

  const reset = useCallback(() => setResult({ data: null, error: null, fieldErrors: {} }), []);

  return { ...result, pending, run, reset };
}
