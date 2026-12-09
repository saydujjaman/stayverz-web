import { Sparkle } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

interface AssistantCardProps {
  title: ReactNode;
  body: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Teal Assistant suggestion card used across the host handoff. */
export function AssistantCard({ title, body, actions, className }: AssistantCardProps) {
  const t = useT();
  return (
    <div className={cn("rounded-card bg-teal-tint p-4", className)}>
      <p className="flex items-center gap-1.5 text-small font-medium text-teal-strong">
        <Sparkle className="size-3.5" aria-hidden="true" />
        {t("assistant.label")}
      </p>
      <p className="mt-2.5 text-[16px] font-semibold leading-6 text-ink">{title}</p>
      <p className="mt-2 text-body text-ink-secondary">{body}</p>
      {actions ? <div className="mt-3.5 flex flex-wrap gap-2.5">{actions}</div> : null}
    </div>
  );
}
