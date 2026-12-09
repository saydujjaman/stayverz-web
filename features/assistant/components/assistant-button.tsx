"use client";

import { Sparkle } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAssistant } from "../assistant-context";
import { useT } from "@/lib/i18n/client";

export function AssistantButton() {
  const { open, toggle } = useAssistant();
  const t = useT();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls="assistant-panel"
      className={cn(
        "inline-flex h-[31px] items-center gap-1.5 rounded-full px-3 text-body font-medium transition-colors",
        open ? "bg-teal text-accent-foreground" : "bg-teal-tint text-teal",
      )}
    >
      <Sparkle className="size-4" aria-hidden="true" />
      {t("assistant.label")}
    </button>
  );
}
