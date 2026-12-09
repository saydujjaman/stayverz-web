"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { draftHref } from "@/config/onboarding";
import { useT } from "@/lib/i18n/client";
import { goLiveAction, sendAppLinkAction } from "../actions";

export function SendAppLinkButton({ label }: { label: string }) {
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await sendAppLinkAction();
          notify(result.ok ? { tone: "success", message: result.data } : { tone: "error", message: result.message });
        })
      }
      className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong"
    >
      {label}
    </button>
  );
}

/** S8 buttons: both move on to S9 You are live. */
export function WelcomeActions({ draftId }: { draftId: string }) {
  const router = useRouter();
  const { notify } = useToast();
  const t = useT();
  const [pending, startTransition] = useTransition();
  const goLive = () =>
    startTransition(async () => {
      const result = await goLiveAction(draftId);
      if (!result.ok) return notify({ tone: "error", message: result.message });
      router.push(draftHref(draftId, "live"));
    });
  return (
    <div className="mt-7 flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-center sm:gap-9">
      <button type="button" disabled={pending} onClick={goLive} className="h-11 px-3 text-[16px] font-semibold text-ink hover:text-ink-secondary">
        {t("onboarding.watchLater")}
      </button>
      <button type="button" disabled={pending} onClick={goLive} className="h-[46px] w-full rounded-control bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary-strong sm:w-auto">
        {t("onboarding.continueToListing")}
      </button>
    </div>
  );
}
