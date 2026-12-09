"use client";

import type { ReactNode } from "react";
import type { OnboardingAssistant, OnboardingStep } from "@/types/onboarding";
import { AmenitiesStep } from "./steps/amenities-step";
import { PhotosStep } from "./steps/photos-step";
import { PlaceStep } from "./steps/place-step";
import { PricingStep } from "./steps/pricing-step";
import { ReviewStep } from "./steps/review-step";
import { VerifyStep } from "./steps/verify-step";

const STEP_COMPONENTS = {
  place: PlaceStep,
  amenities: AmenitiesStep,
  photos: PhotosStep,
  pricing: PricingStep,
  verify: VerifyStep,
  review: ReviewStep,
} satisfies Record<OnboardingStep, (props: { assistant: OnboardingAssistant }) => ReactNode>;

export function StepView({ step, assistant }: { step: OnboardingStep; assistant: OnboardingAssistant }) {
  const Step = STEP_COMPONENTS[step];
  return <Step assistant={assistant} />;
}
