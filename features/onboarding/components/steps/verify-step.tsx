"use client";

import { Building2, Camera, Lock, Phone, UserRound } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { HostingAs, OnboardingAssistant } from "@/types/onboarding";
import { uploadDocumentAction } from "../../actions";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { FieldError, Panel, StatusPill } from "../ui";

const identityIcons = { id: UserRound, selfie: Camera, phone: Phone } as const;

const hostingOptions: { value: HostingAs; title: MessageKey; description: MessageKey; icon: typeof UserRound }[] = [
  { value: "person", title: "verifyStep.person", description: "verifyStep.personText", icon: UserRound },
  { value: "business", title: "verifyStep.business", description: "verifyStep.businessText", icon: Building2 },
];

/** S5 Verify your ID. Document photos go straight to the backend and are never kept in the browser. */
export function VerifyStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { draft, values, update, setDraft, errors } = useOnboarding();
  const { notify } = useToast();
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const replace = (file: File | undefined) => {
    if (!file || !target) return;
    const documentId = target;
    const form = new FormData();
    form.append("file", file);
    startTransition(async () => {
      const result = await uploadDocumentAction(draft.id, documentId, form);
      if (!result.ok) return notify({ tone: "error", message: result.message });
      setDraft((current) => ({
        ...current,
        verify: { ...current.verify, documents: current.verify.documents.map((item) => (item.id === result.data.id ? result.data : item)) },
      }));
      notify({ tone: "success", message: t("verifyStep.uploaded", { name: result.data.label }) });
    });
  };

  return (
    <StepFrame step="verify" title={t("verifyStep.title")} subtitle={t("verifyStep.subtitle")} assistant={assistant}>
      <div className="grid gap-6 wide:grid-cols-2">
        <Panel title={t("verifyStep.hostingQuestion")}>
          <div className="space-y-3" role="radiogroup" aria-label={t("verifyStep.hostingAs")}>
            {hostingOptions.map((option) => {
              const checked = values.hostingAs === option.value;
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => update({ hostingAs: option.value })}
                  className={cn(
                    "flex w-full items-center gap-3.5 rounded-tile border px-4 py-4 text-left transition-colors",
                    checked ? "border-primary bg-primary-tint" : "border-border bg-surface hover:bg-surface-subtle",
                  )}
                >
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface", checked ? "text-primary" : "text-ink-secondary")} aria-hidden="true">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-ink">{t(option.title)}</span>
                    <span className="block text-small text-ink-subtle">{t(option.description)}</span>
                  </span>
                  <span className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border-2", checked ? "border-primary" : "border-ink-disabled")} aria-hidden="true">
                    {checked ? <span className="size-2.5 rounded-full bg-primary" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
        <Panel title={t("verifyStep.identity")}>
          <ul className="space-y-5">
            {draft.verify.identity.map((item) => {
              const Icon = identityIcons[item.icon];
              return (
                <li key={item.id} className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-ink">{item.title}</span>
                    <span className="block text-small text-ink-subtle">{item.description}</span>
                  </span>
                  <StatusPill tone="success">{item.status}</StatusPill>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      <Panel title={t("verifyStep.documents")} className="mt-6">
        <ul className="grid gap-4 sm:grid-cols-2">
          {draft.verify.documents.map((document) => (
            <li key={document.id}>
              <div className="flex h-[150px] items-center justify-center rounded-tile bg-border/80 text-[14px] text-ink-subtle">
                {document.uploaded ? document.label : t("verifyStep.addDocument", { name: document.label })}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-body text-ink">{document.label}</span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setTarget(document.id);
                    fileRef.current?.click();
                  }}
                  className="text-body font-semibold text-primary hover:text-primary-strong"
                >
                  {document.uploaded ? t("verifyStep.replace") : t("verifyStep.upload")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            replace(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <FieldError message={errors.documents} />
      </Panel>
      <p className="mt-6 flex items-start gap-2 rounded-control bg-teal-tint px-4 py-2.5 text-[14px] leading-5 text-teal-strong">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {draft.verify.note}
      </p>
    </StepFrame>
  );
}
