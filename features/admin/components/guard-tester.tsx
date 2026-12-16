"use client";

/*
 * File: features/admin/components/guard-tester.tsx — "try a message" box on the guard's Rules tab (web Sprint 10).
 *
 * Why: before switching a rule on or making it stricter, staff want to see what the guard would do with a real
 * sentence. This sends the text to the API's test route, which runs the rules in force and the spam score without
 * storing or sending anything, and shows the verdict (sent / sent with details hidden / not sent), which rules
 * matched, the text as the other person would see it, and the spam score.
 *
 * Server action: testGuardAction (features/admin/chat-live-actions.ts) → POST /v1/admin/chat/guard-rules/test.
 */
import { FlaskConical } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { GuardTestResult } from "@/services/stayverz/chat";
import { testGuardAction } from "../chat-live-actions";

/** Verdict colours: not sent (red), sent with details hidden (amber), sent as written (green). */
const TONE: Record<string, string> = {
  block: "bg-danger-tint text-danger",
  mask: "bg-warning-tint text-warning",
  allow: "bg-success-tint text-success",
};

export function GuardTester() {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [result, setResult] = useState<GuardTestResult | null>(null);
  const test = useAction(testGuardAction);
  const tr = (key: string, fallback: string) => t(key as MessageKey) || fallback;
  // the spam part of the answer: a score from 0 to 1 and the reasons that raised it
  const score = typeof result?.spam.score === "number" ? result.spam.score : null;
  const signals = Array.isArray(result?.spam.reasons) ? (result?.spam.reasons as unknown[]).map(String) : [];

  return (
    <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
      <h2 className="text-h3">{t("admin.guardDesk.tryTitle")}</h2>
      <p className="mt-1 text-small text-ink-subtle">{t("admin.guardDesk.tryHelp")}</p>
      <form
        className="mt-3 grid gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const outcome = await test.run(text);
          if (outcome.ok) setResult(outcome.data);
        }}
      >
        <textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} maxLength={4000} className={cn(controlClasses(false), "h-auto py-2.5")} placeholder={t("admin.guardDesk.tryExample")} aria-label={t("admin.guardDesk.tryTitle")} />
        {test.error ? <p role="alert" className="text-small text-danger">{test.error}</p> : null}
        <Button type="submit" variant="secondary" loading={test.pending} disabled={!text.trim()} leadingIcon={<FlaskConical className="size-4" aria-hidden="true" />} className="justify-self-start">{t("admin.guardDesk.try")}</Button>
      </form>
      {result ? (
        <div className="mt-4 grid gap-2 text-small" aria-live="polite">
          <p className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-[5px] px-2 py-0.5 font-semibold", TONE[result.action] ?? TONE.allow)}>{tr(`admin.guardDesk.verdict.${result.action}`, result.action)}</span>
            {result.rules.length ? <span className="text-ink-secondary">{t("admin.guardDesk.matched", { rules: result.rules.join(", ") })}</span> : null}
          </p>
          <p className="rounded-tile bg-surface-subtle px-3 py-2 text-ink"><span className="block text-caption text-ink-subtle">{t("admin.guardDesk.othersSee")}</span>{result.preview || "—"}</p>
          {score !== null ? <p className="text-ink-secondary">{t("admin.guardDesk.spamScore", { score: score.toFixed(2) })}{signals.length ? ` · ${signals.join(", ")}` : ""}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
