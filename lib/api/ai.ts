import "server-only";

import { hostServices } from "@/services";
import type { AiRecommendation, AiStreamRequest, AssistantContext } from "@/types/ai";
import type { AssistantReply } from "@/types/assistant";
import type { DescriptionMode, OnboardingAssistant, OnboardingStep } from "@/types/onboarding";

/** GET /host/assistant/suggestions */
export function getAIRecommendations(): Promise<AiRecommendation[]> {
  return hostServices().assistant.suggestions();
}

/** POST /host/assistant/messages */
export function askAssistant(message: string): Promise<AssistantReply> {
  return hostServices().assistant.ask(message);
}

/** GET /host/onboarding/assistant?step */
export function getOnboardingAssistant(step: OnboardingStep | "start"): Promise<OnboardingAssistant> {
  return hostServices().onboarding.assistant(step);
}

/** POST /host/onboarding/assistant */
export function askOnboardingAssistant(step: Exclude<AssistantContext, "dashboard">, message: string): Promise<string> {
  return hostServices().onboarding.ask(step, message);
}

/** GET /host/listings/draft/:id/titles */
export function suggestListingTitles(draftId: string, page: number): Promise<string[]> {
  return hostServices().onboarding.titles(draftId, page);
}

/** POST /host/listings/draft/:id/description: write a new description, or make it shorter or warmer. */
export function generateListingDescription(draftId: string, mode: DescriptionMode, attempt: number): Promise<string> {
  return hostServices().onboarding.description(draftId, mode, attempt);
}

/** POST /host/listings/draft/:id/transcribe */
export function transcribeListingField(draftId: string, field: "title" | "description"): Promise<string> {
  return hostServices().onboarding.transcribe(draftId, field);
}

/** POST /ai/stream: an answer as server-sent `AiStreamEvent`s. */
export function streamAI(request: AiStreamRequest, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  return hostServices().ai.stream(request, signal);
}
