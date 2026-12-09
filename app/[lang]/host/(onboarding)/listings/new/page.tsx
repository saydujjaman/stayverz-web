import type { Metadata } from "next";
import { HelpButton, OnboardingHeader } from "@/features/onboarding/components/onboarding-header";
import { StartScreen } from "@/features/onboarding/components/start-screen";
import { withSession } from "@/lib/auth/session";
import { getOnboardingAssistant } from "@/lib/api/ai";
import { getOnboardingStart } from "@/lib/api/listing";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("onboarding.listYourPlace") };
}

/** S00 Start, opened from Listings → Add a place. */
export default async function AddPlacePage() {
  const [start, assistant] = await withSession(() => Promise.all([getOnboardingStart(), getOnboardingAssistant("start")]));
  const { t } = await getI18n();
  return (
    <div className="min-h-dvh bg-background">
      <OnboardingHeader title={t("onboarding.listYourPlace")} action={<HelpButton />} />
      <main id="main-content">
        <StartScreen start={start} assistant={assistant} />
      </main>
    </div>
  );
}
