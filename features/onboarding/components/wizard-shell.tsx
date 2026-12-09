"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { HELP_LINE, ONBOARDING_PARTS, ONBOARDING_STEP_META, STEPS_TOTAL, stepMeta, stepTitle } from "@/config/onboarding";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { ONBOARDING_STEPS, type OnboardingStep } from "@/types/onboarding";
import { useOnboarding } from "./onboarding-context";
import { OnboardingHeader, headerButton } from "./onboarding-header";
import { CheckCircle } from "./ui";

function asStep(segment: string | null): OnboardingStep {
  return ONBOARDING_STEPS.find((step) => step === segment) ?? "place";
}

function Readiness({ value }: { value: number }) {
  const { t, format } = useI18n();
  return (
    <div>
      <div className="flex items-center justify-between text-[14px]">
        <span className="text-ink-subtle">{t("onboarding.listingReady")}</span>
        <span className="font-semibold text-primary">{format.number(value)}%</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label={t("onboarding.listingReady")} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Header, left stepper (a progress bar below 900 px) and the step content. */
export function WizardShell({ children }: { children: ReactNode }) {
  const { draft, values, pending, goTo, saveAndExit } = useOnboarding();
  const { t, format } = useI18n();
  const step = asStep(useSelectedLayoutSegment());
  const meta = stepMeta(step);
  const title = t(stepTitle(step, values.kind));
  const reached = ONBOARDING_STEPS.indexOf(draft.step);
  const current = ONBOARDING_STEPS.indexOf(step);

  return (
    <div className="min-h-dvh bg-background">
      <OnboardingHeader
        bordered
        title={meta.number ? t("onboarding.stepOf", { number: format.number(meta.number), total: format.number(STEPS_TOTAL), title }) : title}
        action={
          <button type="button" className={headerButton} disabled={pending} onClick={() => saveAndExit(step)}>
            {t("onboarding.saveAndExit")}
          </button>
        }
      />
      <div className="border-b border-border bg-surface-subtle px-4 py-3 desktop:hidden">
        <Readiness value={meta.readiness} />
      </div>
      <div className="desktop:grid desktop:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden bg-surface-subtle px-5 pb-6 pt-7 desktop:sticky desktop:top-16 desktop:flex desktop:h-[calc(100dvh-4rem)] desktop:flex-col">
          <Readiness value={meta.readiness} />
          <nav aria-label={t("onboarding.listingSteps")} className="mt-6 flex-1 overflow-y-auto">
            {ONBOARDING_PARTS.map((part) => (
              <div key={part.label} className="mb-3">
                <p className="mb-1.5 px-3 text-label uppercase text-ink-subtle">{t(part.label)}</p>
                <ul>
                  {part.steps.map((id) => {
                    const item = ONBOARDING_STEP_META.find((entry) => entry.id === id) ?? meta;
                    const index = ONBOARDING_STEPS.indexOf(id);
                    const active = id === step;
                    const done = index < current || (index < reached && !active);
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          disabled={index > reached || active}
                          onClick={() => goTo(id)}
                          aria-current={active ? "step" : undefined}
                          className={cn(
                            "flex h-11 w-full items-center gap-3 rounded-control px-3 text-left text-body transition-colors",
                            active ? "bg-primary-tint font-semibold text-primary-strong" : "text-ink enabled:hover:bg-surface",
                          )}
                        >
                          {done ? (
                            <CheckCircle />
                          ) : (
                            <span
                              className={cn(
                                "flex size-6 shrink-0 items-center justify-center rounded-full text-caption",
                                active ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-ink-subtle",
                              )}
                            >
                              {format.number(index + 1)}
                            </span>
                          )}
                          {t(item.label)}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-4 rounded-tile border border-border bg-surface p-3.5">
            <p className="text-body font-semibold text-ink">{t(HELP_LINE.title)}</p>
            <p className="mt-1 text-[13px] leading-5 text-ink-subtle">{t(HELP_LINE.text)}</p>
          </div>
        </aside>
        <main id="main-content" className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
