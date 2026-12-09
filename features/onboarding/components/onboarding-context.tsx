"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, useState, useTransition, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast";
import { ONBOARDING_STEP_META, draftHref } from "@/config/onboarding";
import { useI18n } from "@/lib/i18n/client";
import { validateStep, type StepErrors } from "@/lib/onboarding/validate";
import type { DraftValues, ListingDraft, OnboardingStep } from "@/types/onboarding";
import { saveDraftAction, submitListingAction } from "../actions";

interface OnboardingContextValue {
  draft: ListingDraft;
  values: DraftValues;
  errors: StepErrors;
  pending: boolean;
  update: (patch: Partial<DraftValues>) => void;
  setDraft: (updater: (draft: ListingDraft) => ListingDraft) => void;
  next: (step: OnboardingStep) => void;
  back: (step: OnboardingStep) => void;
  goTo: (step: OnboardingStep) => void;
  saveAndExit: (step: OnboardingStep) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/**
 * One form state for the whole Add a place journey. It lives in the draft
 * layout, so moving between steps keeps every answer; each move also saves the
 * draft to the backend so the host can leave and resume later.
 */
export function OnboardingProvider({ initialDraft, children }: { initialDraft: ListingDraft; children: ReactNode }) {
  const router = useRouter();
  const { notify } = useToast();
  const { t, format } = useI18n();
  const [draft, setDraftState] = useState(initialDraft);
  const [values, setValues] = useState(initialDraft.values);
  const [errors, setErrors] = useState<StepErrors>({});
  const [pending, startTransition] = useTransition();

  const update = useCallback((patch: Partial<DraftValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => (Object.keys(current).length === 0 ? current : {}));
  }, []);

  const setDraft = useCallback((updater: (draft: ListingDraft) => ListingDraft) => setDraftState(updater), []);

  const value = useMemo<OnboardingContextValue>(() => {
    const save = (step: OnboardingStep, check: boolean, then: () => void) =>
      startTransition(async () => {
        const result = await saveDraftAction(draft.id, step, values, check);
        if (!result.ok) {
          setErrors(result.fieldErrors ?? {});
          notify({ tone: "error", message: result.message });
          return;
        }
        setDraftState(result.data);
        then();
      });

    const index = (step: OnboardingStep) => ONBOARDING_STEP_META.findIndex((item) => item.id === step);

    return {
      draft,
      values,
      errors,
      pending,
      update,
      setDraft,
      next(step) {
        const found = validateStep(draft, values, step, { t, format });
        setErrors(found);
        if (Object.keys(found).length > 0) {
          notify({ tone: "error", message: t("onboarding.checkFields") });
          return;
        }
        if (step === "review") {
          startTransition(async () => {
            const result = await submitListingAction(draft.id, values);
            if (!result.ok) {
              notify({ tone: "error", message: result.message });
              return;
            }
            router.push(draftHref(draft.id, "sent"));
          });
          return;
        }
        const target = ONBOARDING_STEP_META[index(step) + 1];
        if (target) save(step, true, () => router.push(draftHref(draft.id, target.id)));
      },
      back(step) {
        const target = ONBOARDING_STEP_META[index(step) - 1];
        save(step, false, () => router.push(target ? draftHref(draft.id, target.id) : "/host/listings/new"));
      },
      goTo(step) {
        router.push(draftHref(draft.id, step));
      },
      saveAndExit(step) {
        save(step, false, () => {
          notify({ tone: "success", message: t("onboarding.savedExit") });
          router.push("/host/listings");
        });
      },
    };
  }, [draft, values, errors, pending, update, setDraft, notify, router, t, format]);

  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding(): OnboardingContextValue {
  const context = use(OnboardingContext);
  if (!context) throw new Error("useOnboarding must be used inside OnboardingProvider.");
  return context;
}
