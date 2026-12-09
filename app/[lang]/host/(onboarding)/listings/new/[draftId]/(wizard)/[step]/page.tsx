import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { draftHref, stepMeta } from "@/config/onboarding";
import { StepView } from "@/features/onboarding/components/step-view";
import { withSession } from "@/lib/auth/session";
import { getOnboardingAssistant } from "@/lib/api/ai";
import { getListingDraft } from "@/lib/api/listing";
import { getI18n } from "@/lib/i18n/server";
import { ONBOARDING_STEPS, type OnboardingStep } from "@/types/onboarding";

function asStep(value: string): OnboardingStep | null {
  return ONBOARDING_STEPS.find((step) => step === value) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/[lang]/host/listings/new/[draftId]/[step]">): Promise<Metadata> {
  const step = asStep((await params).step);
  const { t } = await getI18n();
  return { title: t(step ? stepMeta(step).label : "onboarding.listYourPlace") };
}

/** S1 to S6. Steps not reached yet send the host back to where they are. */
export default async function StepPage({ params }: PageProps<"/[lang]/host/listings/new/[draftId]/[step]">) {
  const { draftId, step: stepParam } = await params;
  const step = asStep(stepParam);
  if (!step) notFound();
  const [draft, assistant] = await withSession(() => Promise.all([getListingDraft(draftId), getOnboardingAssistant(step)]));
  if (!draft) notFound();
  if (ONBOARDING_STEPS.indexOf(step) > ONBOARDING_STEPS.indexOf(draft.step)) redirect(draftHref(draftId, draft.step));
  return <StepView step={step} assistant={assistant} />;
}
