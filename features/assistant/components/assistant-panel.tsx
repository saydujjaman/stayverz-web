"use client";

import { ArrowRight, Mic, Sparkle, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { AssistantSuggestion } from "@/types/assistant";
import { askAssistantAction } from "../actions";
import { useAssistant } from "../assistant-context";

interface ChatLine {
  id: string;
  from: "host" | "assistant";
  text: string;
}

/**
 * Assistant panel (handoff 09.1): a 380 px column on the right that pushes the page
 * on desktop; below 900 px a bottom sheet at 90 % height.
 */
export function AssistantPanel({ suggestions, hostName }: { suggestions: AssistantSuggestion[]; hostName: string }) {
  const t = useT();
  const { open, setOpen } = useAssistant();
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    setError(null);
    setDraft("");
    setLines((current) => [...current, { id: `host_${current.length}`, from: "host", text }]);
    startTransition(async () => {
      const result = await askAssistantAction(text);
      if (result.ok) {
        setLines((current) => [...current, { id: result.data.id, from: "assistant", text: result.data.text }]);
      } else {
        setError(result.message);
      }
    });
  };

  const visible = suggestions.filter((item) => !dismissed.has(item.id));

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={cn("fixed inset-0 z-40 bg-overlay desktop:hidden", open ? "block animate-fade-in" : "hidden")}
      />
      <aside
        id="assistant-panel"
        aria-label={t("assistant.name")}
        className={cn(
          "fixed z-50 flex flex-col bg-surface",
          "inset-x-0 bottom-0 h-[90dvh] rounded-t-sheet shadow-modal",
          "desktop:inset-x-auto desktop:bottom-0 desktop:right-0 desktop:top-header desktop:h-auto desktop:w-[380px] desktop:rounded-none desktop:shadow-none",
          open ? "flex animate-sheet-in desktop:animate-none" : "hidden",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border desktop:hidden" aria-hidden="true" />
        <div className="flex items-center gap-3 px-5 pb-4 pt-3 desktop:pl-0 desktop:pr-5 desktop:pt-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-tint text-teal" aria-hidden="true">
            <Sparkle className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-ink">{t("assistant.name")}</p>
            <p className="text-small text-teal">{t("assistant.status")}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex size-7 items-center justify-center rounded-full bg-surface-subtle text-ink hover:bg-border"
            aria-label={t("assistant.close")}
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 pb-4 desktop:pl-0">
          {visible.map((item) => (
            <div key={item.id} className="rounded-card bg-teal-tint p-4">
              <p className="flex items-center gap-1.5 text-small font-medium text-teal-strong">
                <Sparkle className="size-3.5" aria-hidden="true" />
                {t("assistant.label")}
              </p>
              <p className="mt-2.5 text-[16px] font-semibold leading-6 text-ink">{item.title}</p>
              <p className="mt-2 text-body text-ink-secondary">{item.body}</p>
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                {item.actions.map((action) =>
                  action.kind === "link" && action.href ? (
                    <Link
                      key={action.label}
                      href={action.href}
                      className="inline-flex h-10 items-center rounded-tile border-[1.5px] border-border bg-surface px-5 text-[16px] font-medium text-ink hover:bg-surface-subtle"
                    >
                      {action.label}
                    </Link>
                  ) : (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => setDismissed((current) => new Set([...current, item.id]))}
                      className="inline-flex h-10 items-center rounded-tile border-[1.5px] border-border bg-surface px-5 text-[16px] font-medium text-ink hover:bg-surface-subtle"
                    >
                      {action.label}
                    </button>
                  ),
                )}
              </div>
            </div>
          ))}

          {lines.map((line) =>
            line.from === "host" ? (
              <p key={line.id} className="ml-auto w-fit max-w-[85%] rounded-tile bg-surface-subtle px-3.5 py-2.5 text-body text-ink">
                {line.text}
              </p>
            ) : (
              <div key={line.id} className="max-w-[92%] rounded-tile bg-teal-tint px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-small text-teal">
                  <span className="rounded-[4px] bg-teal px-1.5 text-label leading-4 tracking-normal text-accent-foreground">{t("assistant.ai")}</span>
                  {t("assistant.sentFor", { name: hostName })}
                </p>
                <p className="mt-1 text-body text-ink">{line.text}</p>
              </div>
            ),
          )}
          {pending ? <p className="text-small text-ink-subtle">{t("assistant.typing")}</p> : null}
          {error ? (
            <p role="alert" className="rounded-control bg-danger-tint px-3.5 py-2 text-[14px] text-danger">
              {error}
            </p>
          ) : null}
        </div>

        <form onSubmit={send} className="shrink-0 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 desktop:pl-0">
          <div className="flex h-[50px] items-center gap-2 rounded-tile border border-border bg-surface pl-4 pr-1.5">
            <label htmlFor="assistant-input" className="sr-only">
              {t("assistant.ask")}
            </label>
            <input
              id="assistant-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("assistant.placeholder")}
              maxLength={1000}
              className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="button"
              disabled
              className="flex size-9 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary"
              aria-label={t("assistant.voiceUnavailable")}
            >
              <Mic className="size-4" />
            </button>
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              className="flex size-9 items-center justify-center rounded-sm bg-primary text-primary-foreground disabled:bg-primary/60"
              aria-label={t("assistant.send")}
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}

/** Pushes the page left by the panel width while the panel is open on desktop. */
export function AssistantAwareContent({ children }: { children: ReactNode }) {
  const { open } = useAssistant();
  return <div className={cn("transition-[padding]", open && "desktop:pr-[380px]")}>{children}</div>;
}
