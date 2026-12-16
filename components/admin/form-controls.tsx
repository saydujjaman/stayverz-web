"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { AiAssistButton } from "@/components/admin/ai-assist";
import { controlClasses, Field } from "@/components/ui/field";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { AiField } from "@/services/stayverz/assist";

export function SelectField({ label, error, helper, options, className, ...props }: Omit<ComponentProps<"select">, "id"> & { label: string; error?: string; helper?: ReactNode; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} helper={helper} className={className}>
      <div className="relative">
        <select id={id} aria-invalid={error ? true : undefined} aria-describedby={error || helper ? `${id}-message` : undefined} className={cn(controlClasses(Boolean(error)), "cursor-pointer appearance-none pr-10 focus:pr-10")} {...props}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
      </div>
    </Field>
  );
}

/**
 * A labelled text box. Web Sprint 14: it carries the AI icon (rewrite or write the text) at the right of its label;
 * `ai` says what kind of text it is (default "other"), or `false` for boxes where AI makes no sense (reasons, codes).
 */
export function TextareaField({ label, error, helper, className, rows = 4, ai = "other", ...props }: Omit<ComponentProps<"textarea">, "id"> & { label: string; error?: string; helper?: ReactNode; ai?: AiField | false }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} helper={helper} className={className} labelAction={ai ? <AiAssistButton targetId={id} field={ai} disabled={Boolean(props.disabled || props.readOnly)} /> : undefined}>
      <textarea id={id} rows={rows} aria-invalid={error ? true : undefined} className={cn(controlClasses(Boolean(error)), "h-auto py-2.5 leading-6")} {...props} />
    </Field>
  );
}

/** The one switch used across the console: 44 x 24 track, 20 px thumb, teal when on. */
export function Switch({ checked, onChange, disabled, label, id, size = "md" }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; label?: string; id?: string; size?: "sm" | "md" }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-5 w-9" : "h-6 w-11",
        checked ? "bg-teal" : "bg-border-strong",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 top-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200",
          size === "sm" ? "size-4" : "size-5",
          checked ? (size === "sm" ? "translate-x-4" : "translate-x-5") : "translate-x-0",
        )}
      />
    </button>
  );
}

export function Toggle({ label, description, checked, onChange, disabled, showState = false }: { label: string; description?: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; showState?: boolean }) {
  const id = useId();
  const t = useT();
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <label htmlFor={id} className={cn("min-w-0", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
        <span className={cn("block text-[14px] font-semibold", disabled ? "text-ink-disabled" : "text-ink")}>{label}</span>
        {description ? <span className="mt-0.5 block text-small text-ink-subtle">{description}</span> : null}
      </label>
      <span className="flex shrink-0 items-center gap-2">
        {showState ? <span className={cn("text-caption font-semibold", checked ? "text-teal-strong" : "text-ink-subtle")}>{t(checked ? "admin.ui.on" : "admin.ui.off")}</span> : null}
        <Switch id={id} checked={checked} onChange={onChange} disabled={disabled} />
      </span>
    </div>
  );
}

export function CheckboxField({ label, checked, onChange, description, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; description?: string; disabled?: boolean }) {
  return (
    <label className={cn("flex items-start gap-3", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 shrink-0" />
      <span className="min-w-0">
        <span className="block text-[14px] text-ink">{label}</span>
        {description ? <span className="block text-caption text-ink-subtle">{description}</span> : null}
      </span>
    </label>
  );
}

/** Radio choices as selectable cards. */
export function RadioCards<V extends string>({ legend, name, value, options, onChange, error }: { legend: string; name: string; value: V; options: { value: V; label: string; description?: string }[]; onChange: (value: V) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-small font-semibold text-ink">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className={cn("flex cursor-pointer items-start gap-3 rounded-control border px-3.5 py-3 transition-colors", value === option.value ? "border-teal bg-teal-tint/50" : "border-border hover:border-border-strong")}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-ink">{option.label}</span>
              {option.description ? <span className="block text-caption text-ink-subtle">{option.description}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="mt-1.5 text-caption text-danger">{error}</p> : null}
    </fieldset>
  );
}

/** Search box with an icon and a clear button. */
export function SearchField({ value, onChange, placeholder, label, className }: { value: string; onChange: (value: string) => void; placeholder: string; label?: string; className?: string }) {
  const t = useT();
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label ?? placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-10 w-full rounded-control border border-border bg-surface pl-9 pr-9 text-small text-ink outline-none transition-colors placeholder:text-ink-subtle hover:border-border-strong focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06] [&::-webkit-search-cancel-button]:hidden" />
      {value ? (
        <button type="button" onClick={() => onChange("")} aria-label={t("admin.ui.clearSearch")} className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-subtle hover:text-ink">
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </label>
  );
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border/80 bg-surface shadow-card p-5">
      <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-0.5 text-small text-ink-subtle">{description}</p> : null}
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}
