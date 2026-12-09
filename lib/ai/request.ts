import type { AiStreamRequest, AssistantContext } from "@/types/ai";
import { ONBOARDING_STEPS } from "@/types/onboarding";

const ID_PATTERN = /^[a-z0-9_-]{1,80}$/i;
const MAX_MESSAGE = 2000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isContext(value: unknown): value is AssistantContext {
  return value === "dashboard" || value === "start" || ONBOARDING_STEPS.some((step) => step === value);
}

function readMessage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= MAX_MESSAGE ? text : null;
}

/** Validates an AI stream request from the browser; null when anything is off. */
export function readAiStreamRequest(value: unknown): AiStreamRequest | null {
  if (!isRecord(value)) return null;
  switch (value.task) {
    case "listing_description": {
      const { draftId, mode, attempt } = value;
      if (typeof draftId !== "string" || !ID_PATTERN.test(draftId)) return null;
      if (mode !== "write" && mode !== "shorter" && mode !== "warmer") return null;
      if (typeof attempt !== "number" || !Number.isInteger(attempt) || attempt < 0 || attempt > 50) return null;
      return { task: "listing_description", draftId, mode, attempt };
    }
    case "assistant_chat": {
      const message = readMessage(value.message);
      return message && isContext(value.context) ? { task: "assistant_chat", context: value.context, message } : null;
    }
    case "host_support": {
      const message = readMessage(value.message);
      return message ? { task: "host_support", message } : null;
    }
    default:
      return null;
  }
}
