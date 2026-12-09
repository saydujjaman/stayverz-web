"use client";

import Link from "next/link";
import { useState } from "react";
import type { AssistantSuggestion } from "@/types/assistant";
import { AssistantCard } from "./assistant-card";

const actionClass =
  "inline-flex h-10 items-center rounded-tile border-[1.5px] border-border bg-surface px-5 text-[16px] font-medium text-ink transition-colors hover:bg-surface-subtle";

/** Assistant suggestion from the backend; link actions navigate, dismiss actions hide the card. */
export function SuggestionCard({ suggestion, className }: { suggestion: AssistantSuggestion | null; className?: string }) {
  const [dismissed, setDismissed] = useState(false);
  if (!suggestion || dismissed) return null;
  return (
    <AssistantCard
      className={className}
      title={suggestion.title}
      body={suggestion.body}
      actions={
        suggestion.actions.length > 0
          ? suggestion.actions.map((action) =>
              action.kind === "link" && action.href ? (
                <Link key={action.label} href={action.href} className={actionClass}>
                  {action.label}
                </Link>
              ) : (
                <button key={action.label} type="button" onClick={() => setDismissed(true)} className={actionClass}>
                  {action.label}
                </button>
              ),
            )
          : undefined
      }
    />
  );
}
