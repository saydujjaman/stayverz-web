"use client";

/*
 * File: features/admin/components/blog-ai-writer.tsx — "Write with AI" in the blog editor (web Sprint 14).
 *
 * Why: content staff give a title and the AI drafts the whole post in the post's language: sections, lists, tips,
 * tables, diagrams (drawn by the server as pictures) and picture placeholders that say which photo to add where.
 * The draft fills the editor (and the excerpt, SEO texts and tags when they are empty); nothing is saved until staff
 * save, so they review and change it first. When the article already has text, the dialog says it will be replaced.
 *
 * Server action: blogDraftAction (features/admin/assist-actions.ts) → POST /v1/admin/assist/blog-draft.
 * Shows only when the AI icon may show (components/admin/ai-assist.tsx: switched on, provider ready).
 */
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useAiAssistEnabled } from "@/components/admin/ai-assist";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { blogDraftAction } from "@/features/admin/assist-actions";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { BlogDraft } from "@/services/stayverz/assist";

export function BlogAiWriter({ locale, title, keywords, hasContent, disabled, onDraft }: { locale: "en" | "bn"; title: string; keywords: string; hasContent: boolean; disabled?: boolean; onDraft: (draft: BlogDraft) => void }) {
  const { t } = useI18n();
  const enabled = useAiAssistEnabled();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", length: "medium", audience: "", keywords: "", notes: "" });
  const draft = useAction(blogDraftAction);
  if (!enabled || disabled) return null;

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const input = (key: "title" | "audience" | "keywords", label: string, helper?: string, max = 200) => (
    <label className="grid gap-1 text-small font-semibold text-ink">
      {label}
      <input value={form[key]} onChange={(event) => set(key, event.target.value)} maxLength={max} className={cn(controlClasses(false), "font-normal")} />
      {helper ? <span className="text-caption font-normal text-ink-subtle">{helper}</span> : null}
    </label>
  );

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<Sparkles className="size-4" aria-hidden="true" />}
        onClick={() => {
          // starts from what the editor already has: the title and the SEO keywords
          setForm((current) => ({ ...current, title, keywords }));
          setOpen(true);
        }}
      >
        {t("admin.blogAi.button")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("admin.blogAi.title")}
        description={t("admin.blogAi.help")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>{t("admin.aiAssist.cancel")}</Button>
            <Button
              loading={draft.pending}
              disabled={form.title.trim().length < 5}
              onClick={async () => {
                const outcome = await draft.run({ title: form.title, language: locale, length: form.length, audience: form.audience, keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean), notes: form.notes });
                if (!outcome.ok) return;
                onDraft(outcome.data);
                setOpen(false);
              }}
            >
              {t(hasContent ? "admin.blogAi.replace" : "admin.blogAi.write")}
            </Button>
          </div>
        }
      >
        <div className="grid gap-4">
          {input("title", t("admin.blog.articleTitle"), undefined, 140)}
          <label className="grid gap-1 text-small font-semibold text-ink">
            {t("admin.aiAssist.lengthLabel")}
            <select value={form.length} onChange={(event) => set("length", event.target.value)} className={cn(controlClasses(false), "cursor-pointer font-normal")}>
              {["short", "medium", "long"].map((v) => <option key={v} value={v}>{t(`admin.blogAi.length.${v}` as MessageKey)}</option>)}
            </select>
          </label>
          {input("audience", t("admin.blogAi.audience"), t("admin.blogAi.audienceHelp"))}
          {input("keywords", t("admin.blogAi.keywords"), t("admin.blogAi.keywordsHelp"), 300)}
          <label className="grid gap-1 text-small font-semibold text-ink">
            {t("admin.blogAi.notes")}
            <textarea value={form.notes} onChange={(event) => set("notes", event.target.value)} rows={3} maxLength={1000} placeholder={t("admin.blogAi.notesPlaceholder")} className={cn(controlClasses(false), "h-auto py-2.5 font-normal")} />
          </label>
          <p className="text-caption text-ink-subtle">{t(locale === "bn" ? "admin.blogAi.inBangla" : "admin.blogAi.inEnglish")} {t("admin.blogAi.pictures")}</p>
          {hasContent ? <p className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.blogAi.replaceWarning")}</p> : null}
          {draft.pending ? <p className="text-small text-ink-subtle" aria-live="polite">{t("admin.blogAi.working")}</p> : null}
          {draft.error ? <p role="alert" className="text-small text-danger">{draft.error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
