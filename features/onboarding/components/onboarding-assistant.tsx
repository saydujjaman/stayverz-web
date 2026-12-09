"use client";

import { ArrowRight, Mic, Sparkles, X } from "lucide-react";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { OnboardingAssistant as AssistantView, OnboardingStep } from "@/types/onboarding";
import { askOnboardingAction } from "../actions";

interface Line {
  id: number;
  from: "assistant" | "host";
  text: string;
}

/**
 * The round Assistant button and its chat panel (S00 · Assistant open, S2 ·
 * Assistant open). The close icon or Escape closes it. Below 900 px the panel
 * is a bottom sheet.
 */
export function OnboardingAssistant({ step, view, className }: { step: OnboardingStep | "start"; view: AssistantView; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([{ id: 0, from: "assistant", text: view.greeting }]);
  const [showOptions, setShowOptions] = useState(view.options.length > 0);
  const [suggestion, setSuggestion] = useState(view.suggestion);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const { notify } = useToast();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = (message: string) => {
    const value = message.trim();
    if (!value || pending) return;
    setShowOptions(false);
    setLines((current) => [...current, { id: current.length, from: "host", text: value }]);
    startTransition(async () => {
      const result = await askOnboardingAction(step, value);
      if (!result.ok) {
        notify({ tone: "error", message: result.message });
        return;
      }
      setLines((current) => [...current, { id: current.length, from: "assistant", text: result.data }]);
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(text);
    setText("");
  };

  return (
    <div className={cn("fixed bottom-20 right-4 z-40 desktop:bottom-8 desktop:right-10", className)}>
      {open ? (
        <>
          <button type="button" aria-label={t("assistant.close")} className="fixed inset-0 bg-overlay desktop:hidden" onClick={() => setOpen(false)} />
          <section
            aria-label={t("assistant.name")}
            className="fixed inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-sheet bg-surface p-5 pb-safe shadow-xl animate-sheet-in desktop:absolute desktop:inset-x-auto desktop:bottom-[76px] desktop:right-0 desktop:w-[380px] desktop:animate-fade-in desktop:rounded-card desktop:border desktop:border-border"
          >
            <header className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-teal-tint text-teal">
                <Sparkles className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-ink">{t("assistant.name")}</p>
                <p className="text-small text-teal">{t("assistant.status")}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("assistant.close")} className="flex size-9 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-subtle desktop:hidden">
                <X className="size-4" aria-hidden="true" />
              </button>
            </header>
            <div className="mt-4 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto" aria-live="polite">
              {lines.map((line) => (
                <p
                  key={line.id}
                  className={cn(
                    "max-w-[88%] rounded-tile px-3 py-2.5 text-[14px] leading-5",
                    line.from === "assistant" ? "w-fit bg-surface-subtle text-ink" : "ml-auto bg-primary-tint text-ink",
                  )}
                >
                  {line.text}
                </p>
              ))}
              {showOptions
                ? view.options.map((option) => (
                    <button
                      key={option.title}
                      type="button"
                      onClick={() => ask(option.title)}
                      className="rounded-tile border border-border px-4 py-2.5 text-left transition-colors hover:bg-surface-subtle"
                    >
                      <span className="block text-[14px] font-semibold text-ink">{option.title}</span>
                      <span className="block text-small text-ink-subtle">{option.description}</span>
                    </button>
                  ))
                : null}
              {suggestion ? (
                <div className="rounded-tile bg-teal-tint p-4">
                  <p className="flex items-center gap-1.5 text-small font-medium text-teal-strong">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    {t("assistant.label")}
                  </p>
                  <p className="mt-2 text-body font-semibold text-ink">{suggestion.title}</p>
                  <p className="mt-1.5 text-[14px] leading-5 text-ink-secondary">{suggestion.body}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {suggestion.actions.map((action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => {
                          setSuggestion(null);
                          setLines((current) => [...current, { id: current.length, from: "host", text: action }]);
                        }}
                        className="h-10 rounded-control border border-border bg-surface px-5 text-[14px] font-semibold text-ink hover:bg-surface-subtle"
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <form onSubmit={submit} className="mt-4 flex items-center gap-2 rounded-tile border border-border py-1.5 pl-3.5 pr-1.5">
              <label htmlFor={`assistant-${step}`} className="sr-only">
                {t("assistant.ask")}
              </label>
              <input
                id={`assistant-${step}`}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={t("assistant.placeholder")}
                maxLength={2000}
                className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-subtle"
              />
              <button type="button" disabled title={t("assistant.voiceUnavailable")} className="flex size-9 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary">
                <Mic className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("assistant.voiceUnavailable")}</span>
              </button>
              <button type="submit" disabled={pending || !text.trim()} aria-label={t("assistant.send")} className="flex size-9 items-center justify-center rounded-sm bg-primary text-primary-foreground disabled:bg-primary/60">
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </form>
          </section>
        </>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? t("assistant.close") : t("assistant.open")}
        className={cn(
          "relative flex size-14 items-center justify-center rounded-full border-[3px] border-surface bg-teal text-accent-foreground shadow-[0_8px_24px_color-mix(in_srgb,var(--color-teal)_35%,transparent)] transition-transform hover:scale-105 desktop:size-[60px]",
          open && "max-desktop:hidden",
        )}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Sparkles className="size-5" aria-hidden="true" />}
      </button>
    </div>
  );
}
