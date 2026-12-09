import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { draftHref } from "@/config/onboarding";
import { HelpButton, OnboardingHeader } from "@/features/onboarding/components/onboarding-header";
import { withSession } from "@/lib/auth/session";
import { getListingStatus } from "@/lib/api/listing";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("onboarding.youAreLive") };
}

/** S9 You are live. "Finish setup" (S9.1, S9.2) comes later, so it is not shown. */
export default async function LivePage({ params }: PageProps<"/[lang]/host/listings/new/[draftId]/live">) {
  const { draftId } = await params;
  const status = await withSession(() => getListingStatus(draftId));
  if (!status) notFound();
  if (status.status === "in_review") redirect(draftHref(draftId, "sent"));
  const { t } = await getI18n();

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <OnboardingHeader bordered title={t("nav.listings")} action={<HelpButton />} />
      <main id="main-content" className="flex flex-1 flex-col items-center justify-center bg-teal-tint px-4 py-16 text-center">
        <span className="flex size-[104px] items-center justify-center rounded-full bg-surface text-teal desktop:size-[120px]" aria-hidden="true">
          <Check className="size-10" strokeWidth={2.5} />
        </span>
        <h1 className="mt-10 text-[36px] font-bold leading-[42px] tracking-[-0.03em] text-ink desktop:text-[56px] desktop:leading-[64px]">{t("onboarding.youAreLiveName", { name: status.hostFirstName })}</h1>
        <p className="mt-4 max-w-[660px] text-[16px] text-ink-secondary desktop:text-[20px] desktop:leading-8">{status.liveText}</p>
        <div className="mt-10 flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <Link href="/host/dashboard" className="flex h-12 items-center justify-center rounded-control border border-border bg-surface px-5 text-[16px] font-semibold text-ink hover:bg-surface-subtle">
            {t("onboarding.goToToday")}
          </Link>
          <Link href="/host/listings" className="flex h-12 items-center justify-center rounded-control bg-primary px-5 text-[16px] font-semibold text-primary-foreground hover:bg-primary-strong">
            {t("onboarding.viewListing")}
          </Link>
        </div>
      </main>
    </div>
  );
}
