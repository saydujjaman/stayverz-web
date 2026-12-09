"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readEvents } from "@/lib/ai/sse";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import type { AiStreamRequest } from "@/types/ai";

export type AiStatus = "idle" | "streaming" | "done" | "error" | "cancelled";

export type AiOutcome = { ok: true; text: string } | { ok: false; cancelled: boolean; message: string };

const TIMEOUT_MS = 60_000;

const MESSAGES: Record<number, MessageKey> = {
  401: "errors.unauthorized",
  403: "errors.forbidden",
  422: "ai.invalidRequest",
  429: "ai.busy",
};

/**
 * Streams an AI answer from the Node.js API through /ai/stream. Text arrives
 * token by token; `cancel()` aborts it; a new request cancels the previous one.
 * No provider keys or model calls exist in the browser.
 */
export function useAI() {
  const t = useT();
  const [status, setStatus] = useState<AiStatus>("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const stream = useCallback(
    async (request: AiStreamRequest, onText?: (text: string) => void): Promise<AiOutcome> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const timeout = setTimeout(() => controller.abort("timeout"), TIMEOUT_MS);
      setStatus("streaming");
      setText("");
      setError(null);

      let collected = "";
      try {
        const response = await fetch("/ai/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          throw new Error(t(MESSAGES[response.status] ?? "ai.failed"));
        }
        for await (const event of readEvents(response.body)) {
          if (event.type === "token") {
            collected += event.text;
            setText(collected);
            onText?.(collected);
          } else if (event.type === "error") {
            throw new Error(event.message);
          } else {
            break;
          }
        }
        setStatus("done");
        return { ok: true, text: collected };
      } catch (caught) {
        if (controller.signal.aborted) {
          const timedOut = controller.signal.reason === "timeout";
          const message = timedOut ? t("errors.timeout") : t("ai.cancelled");
          setStatus(timedOut ? "error" : "cancelled");
          if (timedOut) setError(message);
          return { ok: false, cancelled: !timedOut, message };
        }
        const message = caught instanceof Error && caught.message ? caught.message : t("ai.failed");
        setStatus("error");
        setError(message);
        return { ok: false, cancelled: false, message };
      } finally {
        clearTimeout(timeout);
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [t],
  );

  return { status, text, error, streaming: status === "streaming", stream, cancel };
}
