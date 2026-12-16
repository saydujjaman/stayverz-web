"use client";

/*
 * File: features/admin/components/ai-try-chat.tsx — try an AI assistant before switching it on (web Sprint 13).
 *
 * Why: staff check what Stayverz's assistant would answer (from its intents, FAQs, documents and examples, or by
 * handing over to a person) after adding knowledge, without any guest or host seeing it. Each answer shows where it
 * came from, so a wrong answer can be traced to the intent or FAQ to fix. Nothing is sent to anyone.
 *
 * Server action: tryAssistantAction (features/admin/ai-live-actions.ts) → POST /v1/admin/ai-desk/:assistant/try.
 */
import { RotateCcw, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import { tryAssistantAction } from "../ai-live-actions";

interface Turn {
  role: "user" | "assistant";
  content: string;
  /** where an answer came from: intent | faq | example | ai | handover */
  source?: string;
  intent?: string | null;
}

export function AiTryChat({ assistant }: { assistant: string }) {
  const { t } = useI18n();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const ask = useAction(tryAssistantAction);
  const tr = (key: string, fallback: string) => t(key as MessageKey) || fallback;

  return (
    <section className="grid gap-3 rounded-card border border-border/80 bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-h3">{t("admin.aiDesk.tryTitle")}</h2>
          <p className="mt-1 text-small text-ink-subtle">{t("admin.aiDesk.tryHelp")}</p>
        </div>
        {turns.length ? (
          <Button variant="ghost" size="sm" onClick={() => setTurns([])} leadingIcon={<RotateCcw className="size-4" aria-hidden="true" />}>{t("admin.aiDesk.tryReset")}</Button>
        ) : null}
      </div>
      <ol className="grid max-h-[28rem] gap-2 overflow-y-auto" aria-live="polite">
        {turns.map((turn, index) => (
          <li key={index} className={cn("max-w-[85%] rounded-tile px-3.5 py-2.5 text-small", turn.role === "user" ? "ml-auto bg-primary-tint" : "bg-surface-subtle")}>
            <p className="whitespace-pre-line text-ink">{turn.content}</p>
            {turn.role === "assistant" && turn.source ? (
              <p className="mt-1 text-caption text-ink-subtle">
                {tr(`admin.aiDesk.source.${turn.source}`, turn.source)}
                {turn.intent ? ` · ${turn.intent}` : ""}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
      <form
        className="flex items-end gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          const history = turns.map((turn) => ({ role: turn.role, content: turn.content }));
          const outcome = await ask.run(assistant, text, history);
          if (!outcome.ok) return;
          setTurns((current) => [...current, { role: "user", content: text }, { role: "assistant", content: outcome.data.text, source: outcome.data.source, intent: outcome.data.intent }]);
          setDraft("");
        }}
      >
        <textarea rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} className={cn(controlClasses(false), "h-auto flex-1 py-2.5")} placeholder={t("admin.aiDesk.tryPlaceholder")} aria-label={t("admin.aiDesk.tryTitle")} />
        <Button type="submit" loading={ask.pending} disabled={!draft.trim()} leadingIcon={<Send className="size-4" aria-hidden="true" />}>{t("admin.aiDesk.send")}</Button>
      </form>
      {ask.error ? <p role="alert" className="text-small text-danger">{ask.error}</p> : null}
    </section>
  );
}
