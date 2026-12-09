import type { AssistantSuggestion } from "@/types/assistant";
import type { DescriptionMode, OnboardingStep } from "@/types/onboarding";

/** AI features the frontend uses. All of them run on the Node.js API; the frontend holds no provider keys. */
export const AI_TASKS = [
  "listing_description",
  "listing_titles",
  "improve_content",
  "recommendations",
  "assistant_chat",
  "host_support",
] as const;

export type AiTask = (typeof AI_TASKS)[number];

/** Where an Assistant conversation happens, so the backend can ground its answer. */
export type AssistantContext = "dashboard" | "start" | OnboardingStep;

/** Requests that stream their answer token by token. */
export type AiStreamRequest =
  | { task: "listing_description"; draftId: string; mode: DescriptionMode; attempt: number }
  | { task: "assistant_chat"; context: AssistantContext; message: string }
  | { task: "host_support"; message: string };

/** One server-sent event of an AI stream: `data: <AiStreamEvent JSON>`. */
export type AiStreamEvent =
  | { type: "token"; text: string }
  | { type: "done" }
  | { type: "error"; code: string; message: string };

export type AiRecommendation = AssistantSuggestion;
