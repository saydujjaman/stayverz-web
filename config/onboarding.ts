import type { MessageKey } from "@/lib/i18n/translate";
import type { OnboardingStep, PlaceKind } from "@/types/onboarding";

/** Step names, parts and readiness from the SHORT host journey (S1 to S6). */
export interface StepMeta {
  id: OnboardingStep;
  /** Dictionary keys for the step name and its Next button. */
  label: MessageKey;
  /** "Step N of 5"; the review step has no number. */
  number: number | null;
  readiness: number;
  next: MessageKey;
}

export const ONBOARDING_STEP_META: readonly StepMeta[] = [
  { id: "place", label: "onboarding.stepPlace", number: 1, readiness: 20, next: "onboarding.nextAmenities" },
  { id: "amenities", label: "onboarding.stepAmenities", number: 2, readiness: 40, next: "onboarding.nextPhotos" },
  { id: "photos", label: "onboarding.stepPhotos", number: 3, readiness: 60, next: "onboarding.nextPricing" },
  { id: "pricing", label: "onboarding.stepPricing", number: 4, readiness: 75, next: "onboarding.nextVerify" },
  { id: "verify", label: "onboarding.stepVerify", number: 5, readiness: 90, next: "onboarding.nextReview" },
  { id: "review", label: "onboarding.stepReview", number: null, readiness: 95, next: "onboarding.sendForReview" },
];

export const ONBOARDING_PARTS: readonly { label: MessageKey; steps: readonly OnboardingStep[] }[] = [
  { label: "onboarding.part1", steps: ["place", "amenities"] },
  { label: "onboarding.part2", steps: ["photos"] },
  { label: "onboarding.part3", steps: ["pricing", "verify"] },
  { label: "onboarding.partFinish", steps: ["review"] },
];

export const STEPS_TOTAL = 5;

export function stepMeta(step: OnboardingStep): StepMeta {
  return ONBOARDING_STEP_META.find((item) => item.id === step) ?? ONBOARDING_STEP_META[0];
}

/** The header title key; step 1 is named after the place kind. */
export function stepTitle(step: OnboardingStep, kind: PlaceKind): MessageKey {
  if (step === "place" && kind === "hotel") return "onboarding.stepHotel";
  return stepMeta(step).label;
}

export function draftHref(draftId: string, step?: OnboardingStep | "sent" | "welcome" | "live"): string {
  return step ? `/host/listings/new/${draftId}/${step}` : `/host/listings/new/${draftId}`;
}

export const HELP_LINE: { title: MessageKey; text: MessageKey } = {
  title: "onboarding.helpTitle",
  text: "onboarding.helpText",
};
