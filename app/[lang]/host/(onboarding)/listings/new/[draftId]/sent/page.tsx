import { CalendarDays, Check, Clock3, ImageIcon, Link2, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { draftHref } from "@/config/onboarding";
import { HelpButton, OnboardingHeader } from "@/features/onboarding/components/onboarding-header";
import { SendAppLinkButton } from "@/features/onboarding/components/status-actions";
import { withSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";
import { getListingStatus } from "@/lib/api/listing";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("onboarding.listingStatus") };
}

const waitIcons = { calendar: CalendarDays, link: Link2, phone: Phone } as const;

/** S7 Sent · in review. */
export default async function SentPage({ params }: PageProps<"/[lang]/host/listings/new/[draftId]/sent">) {
  const { draftId } = await params;
  const status = await withSession(() => getListingStatus(draftId));
  if (!status) notFound();
  if (status.status === "approved") redirect(draftHref(draftId, "welcome"));
  if (status.status === "live") redirect(draftHref(draftId, "live"));
  const { t } = await getI18n();

  return (
    <div className="min-h-dvh bg-background">
      <OnboardingHeader title={t("onboarding.listingStatus")} action={<HelpButton />} />
      <main id="main-content" className="mx-auto w-full max-w-[1232px] px-4 pb-32 pt-6 desktop:px-14 desktop:pt-12">
        <h1 className="text-[26px] font-bold leading-8 tracking-[-0.02em] text-ink desktop:text-display">{t("onboarding.withTeam")}</h1>
        <p className="mt-2 text-body text-ink-subtle desktop:text-[16px]">{t("onboarding.checking")}</p>
        <div className="mt-7 grid gap-6 desktop:grid-cols-[minmax(0,680px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <section className="flex flex-col gap-4 rounded-card border border-border p-4 sm:flex-row sm:items-center">
              <span className="flex h-40 shrink-0 items-center justify-center rounded-tile bg-border/80 text-ink-secondary sm:w-[220px]" aria-hidden="true">
                <ImageIcon className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-ink">{status.title}</p>
                <p className="mt-1 text-[14px] text-ink-subtle">{status.summary}</p>
              </div>
              <span className="self-start rounded-full bg-warning-tint px-2.5 py-0.5 text-caption font-semibold text-warning sm:self-center">{t("onboarding.inReview")}</span>
            </section>
            <ol className="rounded-card border border-border p-5">
              {status.timeline.map((item, index) => (
                <li key={item.title} className="relative flex gap-3.5 pb-6 last:pb-0">
                  {index < status.timeline.length - 1 ? (
                    <span aria-hidden="true" className={cn("absolute left-[13px] top-7 h-[calc(100%-28px)] w-0.5", item.state === "done" ? "bg-teal" : "bg-border")} />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "relative flex size-7 shrink-0 items-center justify-center rounded-full",
                      item.state === "done" && "bg-teal text-accent-foreground",
                      item.state === "now" && "border-2 border-primary text-primary",
                      item.state === "next" && "border-2 border-border",
                    )}
                  >
                    {item.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : item.state === "now" ? <Clock3 className="size-3.5" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className={cn("flex items-center gap-2 text-[16px] font-semibold", item.state === "next" ? "text-ink-subtle" : "text-ink")}>
                      {item.title}
                      {item.state === "now" ? <span className="rounded-full bg-primary-tint px-2 py-0.5 text-caption font-semibold text-primary-strong">{t("onboarding.now")}</span> : null}
                    </p>
                    <p className="text-[14px] text-ink-subtle">{item.meta}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-6">
            <section className="rounded-card border border-border p-5 desktop:p-6">
              <h2 className="text-h3 text-ink">{t("onboarding.whileYouWait")}</h2>
              <ul className="mt-4 space-y-5">
                {status.whileYouWait.map((item) => {
                  const Icon = waitIcons[item.icon];
                  return (
                    <li key={item.title} className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
                        <Icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body text-ink">{item.title}</span>
                        <span className="block text-small text-ink-subtle">{item.text}</span>
                      </span>
                      {item.href ? (
                        <Link href={item.href} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
                          {item.action}
                        </Link>
                      ) : (
                        <SendAppLinkButton label={item.action} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="rounded-card bg-surface-subtle p-4">
              <h2 className="text-body font-semibold text-ink">{status.fixNote.title}</h2>
              <p className="mt-1 text-[14px] leading-[22px] text-ink-secondary">{status.fixNote.text}</p>
            </section>
          </div>
        </div>
        <div className="mt-10 flex justify-end border-t border-border pt-10 max-desktop:fixed max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:mt-0 max-desktop:bg-surface max-desktop:px-4 max-desktop:pb-[max(1rem,env(safe-area-inset-bottom))] max-desktop:pt-4">
          <Link href="/host/dashboard" className="flex h-12 w-full items-center justify-center rounded-control bg-primary px-5 text-[16px] font-semibold text-primary-foreground hover:bg-primary-strong desktop:w-auto">
            {t("onboarding.goToToday")}
          </Link>
        </div>
      </main>
    </div>
  );
}
