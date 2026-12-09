import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type TagTone = "primary" | "teal" | "neutral" | "success" | "warning" | "danger";

const toneClasses: Record<TagTone, string> = {
  primary: "bg-primary-tint text-primary-strong",
  teal: "bg-teal-tint text-teal-strong",
  neutral: "bg-surface-subtle text-ink-secondary",
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-warning",
  danger: "bg-danger-tint text-danger",
};

/** Small status tag used in host lists (Arriving, Confirmed, Connected, Verified…). */
export function Tag({ tone, children, className }: { tone: TagTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center whitespace-nowrap rounded-[5px] px-2 text-small font-medium", toneClasses[tone], className)}>
      {children}
    </span>
  );
}
