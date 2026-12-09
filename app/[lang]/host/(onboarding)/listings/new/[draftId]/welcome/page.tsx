import { Maximize, Play } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { draftHref } from "@/config/onboarding";
import { HelpButton, OnboardingHeader } from "@/features/onboarding/components/onboarding-header";
import { WelcomeActions } from "@/features/onboarding/components/status-actions";
import { withSession } from "@/lib/auth/session";
import { getListingStatus } from "@/lib/api/listing";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("onboarding.welcome") };
}

/** S8 Thank you video, shown once the team has approved the listing. */
export default async function WelcomePage({ params }: PageProps<"/[lang]/host/listings/new/[draftId]/welcome">) {
  const { draftId } = await params;
  const status = await withSession(() => getListingStatus(draftId));
  if (!status) notFound();
  if (status.status === "in_review") redirect(draftHref(draftId, "sent"));
  const video = status.welcomeVideo;
  const { t } = await getI18n();

  return (
    <div className="min-h-dvh bg-background">
      <OnboardingHeader title={t("onboarding.welcome")} action={<HelpButton />} />
      <main id="main-content" className="mx-auto w-full max-w-[1040px] px-4 pb-10 pt-6 text-center desktop:pt-[106px]">
        <div className="overflow-hidden rounded-card bg-border shadow-[0_12px_40px_color-mix(in_srgb,var(--color-ink)_8%,transparent)] desktop:rounded-[28px]">
          {video.src ? (
            <video controls preload="metadata" className="aspect-video w-full bg-ink" src={video.src}>
              {video.captionsSrc ? <track kind="captions" srcLang="bn" label="বাংলা" src={video.captionsSrc} default /> : null}
            </video>
          ) : (
            <div className="relative aspect-video">
              <span className="absolute left-1/2 top-[45%] flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-surface shadow-lg desktop:size-[104px]">
                <Play className="ml-1 size-6 fill-primary text-primary desktop:size-8" aria-hidden="true" />
                <span className="sr-only">{t("onboarding.videoUnavailable")}</span>
              </span>
              <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-tile bg-surface px-4 py-2.5 text-[13px] text-ink desktop:inset-x-[18px] desktop:bottom-[18px] desktop:gap-4 desktop:px-6 desktop:py-3.5" aria-hidden="true">
                <Play className="size-3 fill-ink" />
                <span>0:00</span>
                <span className="h-1 flex-1 rounded-full bg-border" />
                <span>{video.duration}</span>
                <span className="hidden rounded-[5px] border border-ink px-1.5 py-0.5 text-caption sm:inline">বাংলা CC</span>
                <Maximize className="size-4" />
              </div>
            </div>
          )}
        </div>
        <h1 className="mt-8 text-[26px] font-bold leading-8 tracking-[-0.02em] text-ink desktop:mt-10 desktop:text-[36px] desktop:leading-[44px]">
          {t("onboarding.thankYou")}
        </h1>
        <p className="mt-3 text-[16px] text-ink-subtle">{t("onboarding.founderMessage")}</p>
        <WelcomeActions draftId={draftId} />
      </main>
    </div>
  );
}
