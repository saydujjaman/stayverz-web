"use client";

/*
 * File: components/admin/ai-assist.tsx — the AI icon on admin text boxes (web Sprint 14).
 *
 * Why: staff asked for AI on every text box: rewrite what is there (friendlier, more formal, shorter, or into
 * another language), or write it from a short instruction ("a polite note that check-in moves to 3 pm"). The result
 * is a preview staff can edit; it goes into the box only when they press "Use this" or "Add to the end".
 *
 *   AiAssistProvider   in the admin layout: asks once per page load whether the icon may show
 *                      (assistConfigAction → GET /v1/assist/config?portal=admin) and which languages it writes in.
 *   AiAssistButton     the icon for one text box, found by its id. Works with controlled and uncontrolled boxes:
 *                      the new text is set the way typing sets it, so the form's own onChange runs.
 *
 * The icon hides itself with sample data, when Settings → assist.rewrite_admin is off, without an AI provider, and
 * on boxes that are disabled or read-only. Outside the admin console (no provider) it never shows.
 * Server actions: features/admin/assist-actions.ts (rewriteAction, writeAction).
 */
import { Sparkles } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { assistConfigAction, rewriteAction, writeAction } from "@/features/admin/assist-actions";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { AiField, AssistConfig } from "@/services/stayverz/assist";

const AssistContext = createContext<AssistConfig | null>(null);

/** Loads the AI icon's settings once for the whole console. */
export function AiAssistProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AssistConfig | null>(null);
  useEffect(() => {
    let alive = true;
    assistConfigAction().then((outcome) => {
      if (alive && outcome.ok) setConfig(outcome.data);
    });
    return () => {
      alive = false;
    };
  }, []);
  return <AssistContext.Provider value={config}>{children}</AssistContext.Provider>;
}

/** Whether the AI icon may show here (inside the admin console, switched on, provider ready). */
export function useAiAssistEnabled(): boolean {
  return Boolean(useContext(AssistContext)?.enabled);
}

/** The text box with this id, if it is one. */
function box(id: string): HTMLTextAreaElement | HTMLInputElement | null {
  const el = typeof document === "undefined" ? null : document.getElementById(id);
  return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el : null;
}

/**
 * Puts text in a box the way typing does: the native value setter, then an "input" event, so React's onChange (and
 * any counter or autosave tied to it) runs for controlled and uncontrolled boxes alike. Respects maxLength.
 */
export function setBoxText(el: HTMLTextAreaElement | HTMLInputElement, text: string) {
  const value = el.maxLength > 0 ? text.slice(0, el.maxLength) : text;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.focus();
}

type Mode = "rewrite" | "write";

/** The AI icon for the text box `targetId`. `field` tells the AI what kind of text it is. */
export function AiAssistButton({ targetId, field = "other", disabled = false }: { targetId: string; field?: AiField; disabled?: boolean }) {
  const config = useContext(AssistContext);
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("rewrite");
  const [current, setCurrent] = useState("");
  const [instruction, setInstruction] = useState("");
  const [tone, setTone] = useState("as_is");
  const [length, setLength] = useState("medium");
  const [language, setLanguage] = useState("en");
  const [result, setResult] = useState<string | null>(null);
  const rewrite = useAction(rewriteAction);
  const write = useAction(writeAction);
  const pending = rewrite.pending || write.pending;
  const error = mode === "rewrite" ? rewrite.error : write.error;

  if (!config?.enabled || disabled) return null;

  /** Opens with the box's text: rewrite when there is text, write when it is empty. */
  const start = () => {
    const el = box(targetId);
    if (!el || el.disabled || el.readOnly) return;
    const text = el.value;
    setCurrent(text);
    setMode(text.trim() ? "rewrite" : "write");
    setResult(null);
    setLanguage(config.defaultLanguage);
    setOpen(true);
  };

  const run = async () => {
    const outcome =
      mode === "rewrite"
        ? await rewrite.run({ text: current, language, tone, field })
        : await write.run({ instruction, current, language, tone, field, length });
    if (outcome.ok) setResult(outcome.data);
  };

  /** Puts the result in the box (replacing it, or after the text already there) and closes. */
  const apply = (how: "replace" | "append") => {
    const el = box(targetId);
    if (!el || result === null) return;
    setBoxText(el, how === "append" && el.value.trim() ? `${el.value.trimEnd()}\n\n${result}` : result);
    setOpen(false);
  };

  const select = (value: string, onChange: (v: string) => void, options: { value: string; label: string }[], label: string) => (
    <label className="grid gap-1 text-small font-semibold text-ink">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={cn(controlClasses(false), "h-9 cursor-pointer py-0")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <button type="button" onClick={start} className="inline-flex items-center gap-1 rounded-control px-1.5 py-0.5 text-caption font-semibold text-primary-strong hover:bg-primary-tint" aria-label={t("admin.aiAssist.open")} title={t("admin.aiAssist.open")}>
        <Sparkles className="size-3.5" aria-hidden="true" />
        {t("admin.aiAssist.icon")}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("admin.aiAssist.title")}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>{t("admin.aiAssist.cancel")}</Button>
            {result !== null ? (
              <>
                <Button variant="secondary" onClick={run} loading={pending}>{t("admin.aiAssist.again")}</Button>
                {mode === "write" && current.trim() ? <Button variant="secondary" onClick={() => apply("append")}>{t("admin.aiAssist.append")}</Button> : null}
                <Button onClick={() => apply("replace")}>{t("admin.aiAssist.use")}</Button>
              </>
            ) : (
              <Button onClick={run} loading={pending} disabled={mode === "rewrite" ? !current.trim() : instruction.trim().length < 3}>{t(mode === "rewrite" ? "admin.aiAssist.rewrite" : "admin.aiAssist.write")}</Button>
            )}
          </div>
        }
      >
        <div className="grid gap-4">
          {/* what the AI should do */}
          <div role="tablist" className="flex gap-1 rounded-control bg-surface-subtle p-1">
            {(["rewrite", "write"] as const).map((value) => (
              <button key={value} role="tab" type="button" aria-selected={mode === value} onClick={() => { setMode(value); setResult(null); }} className={cn("h-8 flex-1 rounded-sm px-3 text-small font-medium", mode === value ? "bg-surface text-ink shadow-card" : "text-ink-secondary hover:text-ink")}>
                {t(value === "rewrite" ? "admin.aiAssist.modeRewrite" : "admin.aiAssist.modeWrite")}
              </button>
            ))}
          </div>
          {mode === "rewrite" ? (
            current.trim() ? <p className="max-h-32 overflow-y-auto whitespace-pre-line rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{current}</p> : <p className="text-small text-ink-subtle">{t("admin.aiAssist.nothingToRewrite")}</p>
          ) : (
            <label className="grid gap-1 text-small font-semibold text-ink">
              {t("admin.aiAssist.instruction")}
              <textarea value={instruction} onChange={(event) => setInstruction(event.target.value)} rows={3} maxLength={1000} placeholder={t("admin.aiAssist.instructionPlaceholder")} className={cn(controlClasses(false), "h-auto py-2.5 font-normal")} />
              {current.trim() ? <span className="text-caption font-normal text-ink-subtle">{t("admin.aiAssist.usesCurrent")}</span> : null}
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            {select(tone, setTone, ["as_is", "friendly", "formal", "shorter"].map((v) => ({ value: v, label: t(`admin.aiAssist.tone.${v}` as MessageKey) })), t("admin.aiAssist.toneLabel"))}
            {select(language, setLanguage, config.languages.map((l) => ({ value: l.code, label: l.nativeName || l.name })), t("admin.aiAssist.language"))}
            {mode === "write" ? select(length, setLength, ["short", "medium", "long"].map((v) => ({ value: v, label: t(`admin.aiAssist.length.${v}` as MessageKey) })), t("admin.aiAssist.lengthLabel")) : null}
          </div>
          {/* the preview: staff can still edit it before using it */}
          {result !== null ? (
            <label className="grid gap-1 text-small font-semibold text-ink">
              {t("admin.aiAssist.result")}
              <textarea value={result} onChange={(event) => setResult(event.target.value)} rows={6} className={cn(controlClasses(false), "h-auto py-2.5 font-normal")} />
            </label>
          ) : null}
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
