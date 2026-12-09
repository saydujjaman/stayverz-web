"use client";

import { Check, ChevronDown, Minus, Plus, Sparkles } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

/** Small building blocks shared by the Add a place steps. */

export function AssistantBadge({ className }: { className?: string }) {
  const t = useT();
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-sm bg-teal-tint px-2 text-caption font-semibold text-teal-strong", className)}>
      <Sparkles className="size-3" aria-hidden="true" />
      {t("onboarding.filledByAssistant")}
    </span>
  );
}

export function Panel({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-card border border-border bg-surface p-4 desktop:p-6", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex flex-wrap items-center gap-2 text-h3 text-ink">{title}</h2>
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function CountBadge({ children }: { children: ReactNode }) {
  return <span className="shrink-0 rounded-sm bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-ink-secondary">{children}</span>;
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 items-center rounded-full border px-[15px] text-body transition-colors",
        selected ? "border-primary bg-primary-tint text-primary-strong" : "border-border bg-surface text-ink hover:bg-surface-subtle",
      )}
    >
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors", checked ? "bg-primary" : "bg-ink-subtle")}
    >
      <span aria-hidden="true" className={cn("inline-block size-5 rounded-full bg-surface transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const t = useT();
  const round = "flex size-8 items-center justify-center rounded-full border border-border-strong bg-surface text-ink transition-colors hover:bg-surface-subtle disabled:text-ink-disabled disabled:hover:bg-surface";
  return (
    <div className="flex shrink-0 items-center gap-3">
      <button type="button" className={round} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={t("onboarding.fewer", { label: label.toLowerCase() })}>
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span className="w-6 text-center text-[16px] font-semibold tabular-nums text-ink" aria-live="polite">
        {value}
      </span>
      <button type="button" className={round} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={t("onboarding.more", { label: label.toLowerCase() })}>
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <label htmlFor={id} className="relative flex min-h-14 flex-col justify-center rounded-control border border-border bg-surface px-[15px] py-2 focus-within:border-primary">
      <span className="text-small text-ink-subtle">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full appearance-none bg-transparent pr-6 text-[16px] leading-6 text-ink outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink-secondary" aria-hidden="true" />
    </label>
  );
}

export function CheckCircle({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full bg-teal text-accent-foreground", className)} aria-hidden="true">
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}

export function FieldError({ message }: { message: string | undefined }) {
  return message ? <p className="mt-2 text-[14px] text-danger">{message}</p> : null;
}

export function StatusPill({ tone, children }: { tone: "success" | "warning" | "primary"; children: ReactNode }) {
  const tones = {
    success: "bg-success-tint text-success",
    warning: "bg-warning-tint text-warning",
    primary: "bg-primary-tint text-primary-strong",
  };
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-caption font-semibold", tones[tone])}>{children}</span>;
}
