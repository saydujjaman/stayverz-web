import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface FieldProps {
  id: string;
  label: string;
  helper?: ReactNode;
  error?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/** Label above, helper or error below, as in 02 · Components > E · Inputs. */
export function Field({ id, label, helper, error, disabled = false, className, children }: FieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className={className}>
      <label htmlFor={id} className={cn("mb-1.5 block text-small font-semibold", disabled ? "text-ink-disabled" : "text-ink")}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={messageId} className="mt-1.5 flex items-center gap-1 text-caption font-normal text-danger">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : helper ? (
        <p id={messageId} className="mt-1.5 text-caption font-normal text-ink-subtle">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

export function controlClasses(error: boolean): string {
  return cn(
    "h-11 w-full rounded-sm border bg-surface px-3.5 text-body text-ink outline-none transition-colors placeholder:text-ink-disabled",
    "hover:border-ink-disabled focus:border-2 focus:border-ink focus:px-[13px]",
    "disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-subtle disabled:text-ink-disabled",
    error ? "border-2 border-danger px-[13px] hover:border-danger focus:border-danger" : "border-border",
  );
}
