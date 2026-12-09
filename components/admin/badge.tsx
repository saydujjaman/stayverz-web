import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone = "primary" | "teal" | "neutral" | "success" | "warning" | "danger";

const TONES: Record<BadgeTone, { box: string; dot: string }> = {
  primary: { box: "bg-primary-tint/70 text-primary-strong ring-primary/15", dot: "bg-primary" },
  teal: { box: "bg-teal-tint/70 text-teal-strong ring-teal/15", dot: "bg-teal" },
  neutral: { box: "bg-surface-subtle text-ink-secondary ring-border-strong/70", dot: "bg-ink-disabled" },
  success: { box: "bg-success-tint/70 text-success ring-success/15", dot: "bg-success-bright" },
  warning: { box: "bg-warning-tint/80 text-warning ring-warning/15", dot: "bg-warning" },
  danger: { box: "bg-danger-tint/70 text-danger ring-danger/15", dot: "bg-danger" },
};

/** Admin status pill: quiet tinted fill, a hairline ring and a status dot. */
export function Badge({ tone, children, dot = true, className }: { tone: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  const style = TONES[tone];
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[12px] font-medium leading-none ring-1 ring-inset", style.box, className)}>
      {dot ? <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", style.dot)} /> : null}
      {children}
    </span>
  );
}
