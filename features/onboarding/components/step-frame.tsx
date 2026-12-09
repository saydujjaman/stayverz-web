"use client";

import type { ReactNode } from "react";
import { stepMeta } from "@/config/onboarding";
import { useT } from "@/lib/i18n/client";
import type { OnboardingAssistant as AssistantView, OnboardingStep } from "@/types/onboarding";
import { CustomFields } from "./custom-fields";
import { OnboardingAssistant } from "./onboarding-assistant";
import { useOnboarding } from "./onboarding-context";
import { AssistantBadge } from "./ui";

interface StepFrameProps {
  step: OnboardingStep;
  title: string;
  subtitle: string;
  assistant: AssistantView;
  /** Shows "Filled by Assistant" above the title. */
  filled?: boolean;
  footerNote?: ReactNode;
  children: ReactNode;
}

/** A step's heading, content, Back / Next bar and the Assistant button. */
export function StepFrame({ step, title, subtitle, assistant, filled = false, footerNote, children }: StepFrameProps) {
  const { pending, next, back } = useOnboarding();
  const t = useT();
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <div className="flex-1 px-4 pb-8 pt-6 desktop:px-10 desktop:pt-10">
        {filled ? <AssistantBadge className="mb-2" /> : null}
        <h1 className="text-[26px] font-bold leading-8 tracking-[-0.02em] text-ink desktop:text-display">{title}</h1>
        <p className="mt-2 text-body text-ink-subtle desktop:text-[16px] desktop:leading-6">{subtitle}</p>
        <div className="mt-6 desktop:mt-7">
          {children}
          <CustomFields step={step} />
        </div>
      </div>
      <div className="sticky bottom-0 z-20 bg-surface px-4 pb-safe desktop:px-10">
        <div className="flex min-h-[72px] items-center gap-3 border-t border-border py-3 desktop:min-h-[108px] desktop:pr-[84px]">
          <button type="button" onClick={() => back(step)} disabled={pending} className="h-11 shrink-0 rounded-control px-3 text-[16px] font-semibold text-ink hover:bg-surface-subtle desktop:px-5">
            {t("onboarding.back")}
          </button>
          <div className="ml-auto flex min-w-0 items-center gap-6">
          {footerNote ? <p className="hidden max-w-[260px] text-small leading-[18px] text-ink-subtle desktop:block">{footerNote}</p> : null}
          <button
            type="button"
            onClick={() => next(step)}
            disabled={pending}
            className="h-12 min-w-0 truncate rounded-control bg-primary px-5 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-strong disabled:bg-primary/70 desktop:px-6"
          >
            {t(stepMeta(step).next)}
          </button>
          </div>
        </div>
      </div>
      <OnboardingAssistant step={step} view={assistant} className="bottom-24 desktop:bottom-[24px]" />
    </div>
  );
}
