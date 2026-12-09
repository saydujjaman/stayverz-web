import { notFound, redirect } from "next/navigation";
import { draftHref } from "@/config/onboarding";
import { OnboardingProvider } from "@/features/onboarding/components/onboarding-context";
import { WizardShell } from "@/features/onboarding/components/wizard-shell";
import { withSession } from "@/lib/auth/session";
import { getListingDraft } from "@/lib/api/listing";

/** Holds the draft for every step, so answers survive moving between steps. */
export default async function WizardLayout({ children, params }: LayoutProps<"/[lang]/host/listings/new/[draftId]">) {
  const { draftId } = await params;
  const draft = await withSession(() => getListingDraft(draftId));
  if (!draft) notFound();
  if (draft.status !== "draft") redirect(draftHref(draft.id, "sent"));
  return (
    <OnboardingProvider initialDraft={draft}>
      <WizardShell>{children}</WizardShell>
    </OnboardingProvider>
  );
}
