"use client";

import { Archive, ArchiveRestore, Eye, EyeOff, Globe, Lock, Plus, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { CheckboxField, TextareaField, Toggle } from "@/components/admin/form-controls";
import { MediaField } from "@/components/cms/media-field";
import { RevisionPanel } from "@/components/cms/revision-panel";
import { SaveStatus } from "@/components/cms/save-status";
import { LazyRichEditor } from "@/components/editor/lazy-editor";
import { useAutosave, type SaveOutcome } from "@/components/editor/use-autosave";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emptyDocument } from "@/lib/content/schema";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { CONTENT_LOCALES, type ContentLocale, type ContentPage, type ContentPageInput, type PageTranslation, type RevisionSummary } from "@/types/cms";
import {
  archivePageAction,
  checkPageSlugAction,
  getPageRevisionAction,
  publishPageAction,
  restorePageRevisionAction,
  savePageDraftAction,
  unarchivePageAction,
  unpublishPageAction,
} from "../actions";

export interface PagePermissions {
  edit: boolean;
  publish: boolean;
  unpublish: boolean;
  restore: boolean;
  delete: boolean;
}

interface PageEditorProps {
  page: ContentPage;
  revisions: RevisionSummary[];
  can: PagePermissions;
  siteUrl: string;
  linkTargets: { title: string; path: string }[];
}

const LANGUAGE: Record<ContentLocale, string> = { en: "English", bn: "বাংলা" };

function blankTranslation(): PageTranslation {
  return { title: "", summary: "", document: emptyDocument(), seo: { metaTitle: "", metaDescription: "", ogImage: "", robotsIndex: true } };
}

export function pagePath(slug: string, locale: ContentLocale): string {
  return `${locale === "bn" ? "/bn" : ""}/pages/${slug}`;
}

/** Website page editor: one working copy, a tab per language, explicit publishing per language. */
export function PageEditor({ page, revisions, can, siteUrl, linkTargets }: PageEditorProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<ContentPageInput>(page.draft);
  const [locale, setLocale] = useState<ContentLocale>(page.draft.translations.en ? "en" : "bn");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<ContentLocale[]>(() => CONTENT_LOCALES.filter((code) => page.draft.translations[code]));
  const [slugFree, setSlugFree] = useState<{ slug: string; free: boolean } | null>(null);
  const archived = page.status === "archived";
  const editable = can.edit && !archived;
  const system = page.kind !== "custom";
  const translation = draft.translations[locale];

  const save = useCallback(
    async (value: ContentPageInput, baseVersion: number, autosave: boolean): Promise<SaveOutcome> => {
      const outcome = await savePageDraftAction(page.id, value, baseVersion, autosave);
      if (outcome.ok) {
        setFieldErrors({});
        return { ok: true, version: outcome.data.version, updatedAt: outcome.data.updatedAt };
      }
      setFieldErrors(outcome.fieldErrors ?? {});
      return { ok: false, conflict: outcome.fieldErrors?.version === "stale", message: outcome.message };
    },
    [page.id],
  );
  const autosave = useAutosave({ value: draft, version: page.version, enabled: editable, save });

  useEffect(() => {
    const slug = draft.slug;
    if (system || !slug || slug === page.slug) return;
    const timer = window.setTimeout(async () => {
      const outcome = await checkPageSlugAction(slug, page.id);
      if (outcome.ok) setSlugFree({ slug, free: outcome.data });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft.slug, page.id, page.slug, system]);

  const setTranslation = (patch: Partial<PageTranslation>) =>
    setDraft((current) => {
      const existing = current.translations[locale] ?? blankTranslation();
      return { ...current, translations: { ...current.translations, [locale]: { ...existing, ...patch } } };
    });
  const setSeo = (patch: Partial<PageTranslation["seo"]>) => translation && setTranslation({ seo: { ...translation.seo, ...patch } });
  const error = (field: string) => fieldErrors[`${locale}.${field}`];
  const slugTaken = slugFree && slugFree.slug === draft.slug && !slugFree.free;
  const live = CONTENT_LOCALES.filter((code) => page.published[code]);
  const available = CONTENT_LOCALES.filter((code) => draft.translations[code]);
  const publishable = chosen.filter((code) => available.includes(code));
  const changedTabs = useMemo(() => new Set(page.unpublishedChanges), [page.unpublishedChanges]);

  /** Publishing always starts from the saved draft: unsaved edits are written first. */
  const afterSave = async <T,>(work: () => Promise<T>): Promise<T | { ok: false; message: string }> => {
    if (editable && !(await autosave.flush())) return { ok: false, message: autosave.error ?? t("cms.save.failed") };
    return work();
  };

  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-6">
        {page.protected ? (
          <p className="flex items-start gap-2 rounded-tile border border-warning/40 bg-warning-tint px-4 py-3 text-small text-ink">
            <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            {t("cms.pages.protectedNotice")}
          </p>
        ) : null}

        <div role="tablist" aria-label={t("cms.pages.languages")} className="flex flex-wrap gap-1 rounded-control bg-surface-subtle p-1">
          {CONTENT_LOCALES.map((code) => (
            <button key={code} role="tab" type="button" aria-selected={locale === code} onClick={() => setLocale(code)} className={cn("inline-flex h-9 items-center gap-2 rounded-sm px-3 text-small font-medium", locale === code ? "bg-surface text-ink shadow-card" : "text-ink-secondary hover:text-ink")}>
              {LANGUAGE[code]}
              {page.published[code] ? <Globe className="size-3.5 text-success" aria-label={t("cms.pages.live")} /> : null}
              {changedTabs.has(code) ? <span className="size-2 rounded-full bg-warning" aria-label={t("cms.lifecycle.pendingShort")} /> : null}
              {!draft.translations[code] ? <span className="text-caption text-ink-subtle">{t("cms.pages.missing")}</span> : null}
            </button>
          ))}
        </div>

        {translation ? (
          <>
            <section className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
              <Input label={t("cms.pages.pageTitle")} value={translation.title} disabled={!editable} onChange={(event) => setTranslation({ title: event.target.value })} error={error("title")} maxLength={140} lang={locale} />
              <TextareaField ai="blog" label={t("cms.pages.summary")} value={translation.summary} disabled={!editable} onChange={(event) => setTranslation({ summary: event.target.value })} rows={2} maxLength={300} helper={t("cms.pages.summaryHelp")} error={error("summary")} lang={locale} />
            </section>
            <LazyRichEditor key={locale} value={translation.document} onChange={(document) => setTranslation({ document })} preset="page" label={t("cms.pages.body")} placeholder={t("cms.pages.bodyPlaceholder")} editable={editable} linkTargets={linkTargets} lang={locale} />
            {error("document") ? <p role="alert" className="text-caption text-danger">{error("document")}</p> : null}
            <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
              <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.seoTitle")}</h2>
              <div className="rounded-tile border border-border p-4" aria-label={t("admin.blog.searchPreview")}>
                <p className="truncate text-caption text-success">{`${siteUrl}${pagePath(draft.slug, locale)}`}</p>
                <p className="truncate text-[18px] leading-6 text-info">{translation.seo.metaTitle || translation.title || t("admin.blog.untitled")}</p>
                <p className="line-clamp-2 text-small text-ink-secondary">{translation.seo.metaDescription || translation.summary || t("admin.blog.noDescription")}</p>
              </div>
              <Input label={t("admin.blog.metaTitle")} value={translation.seo.metaTitle} onChange={(event) => setSeo({ metaTitle: event.target.value })} placeholder={translation.title} error={error("seo.metaTitle")} maxLength={120} />
              <TextareaField ai="blog" label={t("admin.blog.metaDescription")} value={translation.seo.metaDescription} onChange={(event) => setSeo({ metaDescription: event.target.value })} rows={3} placeholder={translation.summary} error={error("seo.metaDescription")} maxLength={320} />
              <MediaField label={t("admin.blog.ogImage")} helper={error("seo.ogImage") ?? t("cms.fields.ogImageHelp")} url={translation.seo.ogImage} disabled={!editable} onChange={(media) => setSeo({ ogImage: media ? new URL(media.url, siteUrl).toString() : "" })} />
              <Toggle label={t("admin.blog.robotsIndex")} checked={translation.seo.robotsIndex} onChange={(value) => setSeo({ robotsIndex: value })} />
            </fieldset>
          </>
        ) : (
          <section className="grid justify-items-start gap-3 rounded-card border border-dashed border-border bg-surface p-6">
            <p className="text-small text-ink-secondary">{t("cms.pages.noTranslation", { language: LANGUAGE[locale] })}</p>
            {editable ? <Button variant="secondary" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setTranslation({})}>{t("cms.pages.addTranslation", { language: LANGUAGE[locale] })}</Button> : null}
          </section>
        )}
      </div>

      <aside className="grid content-start gap-6">
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.publishing")}</h2>
            <Badge tone={page.status === "published" ? "success" : page.status === "unpublished" ? "warning" : "neutral"}>{t(`admin.status.${page.status}`)}</Badge>
          </div>
          <p className="mt-1 text-caption text-ink-subtle">{live.length ? t("cms.pages.liveIn", { languages: live.map((code) => LANGUAGE[code]).join(", ") }) : t("cms.pages.notLive")}</p>
          {page.updatedBy ? <p className="mt-1 text-caption text-ink-subtle">{t("cms.pages.lastEdited", { name: page.updatedBy.name, when: new Date(page.updatedAt).toLocaleString() })}</p> : null}
          {editable ? <div className="mt-3"><SaveStatus state={autosave.state} savedAt={autosave.savedAt} error={autosave.error} onRetry={() => void autosave.flush()} /></div> : null}

          <div className="mt-4 grid gap-3 border-t border-border pt-4">
            {!system ? (
              <Input
                label={t("admin.blog.slug")}
                value={draft.slug}
                disabled={!editable}
                onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))}
                error={fieldErrors.slug ?? (slugTaken ? t("cms.errors.slugTaken") : undefined)}
                helper={live.length && draft.slug !== page.publishedSlug ? t("cms.pages.slugChangeWarning") : `${siteUrl}/pages/${draft.slug}`}
              />
            ) : (
              <p className="text-caption text-ink-subtle">{t("cms.pages.systemSlug", { path: `/pages/${page.slug}` })}</p>
            )}
            {editable ? <Button variant="secondary" onClick={() => void autosave.flush()} loading={autosave.state === "saving"}>{t("admin.blog.saveDraft")}</Button> : null}
            <ButtonLink href={`/admin/content/${page.id}/preview?lang=${locale}`} variant="ghost" size="sm" target="_blank" leadingIcon={<Eye className="size-4" aria-hidden="true" />}>{t("cms.lifecycle.previewDraft")}</ButtonLink>
          </div>

          {can.publish && !archived ? (
            <div className="mt-4 grid gap-2 border-t border-border pt-4">
              <p className="text-small font-semibold text-ink">{t("cms.pages.publishLanguages")}</p>
              {CONTENT_LOCALES.map((code) => (
                <CheckboxField key={code} label={LANGUAGE[code]} description={!draft.translations[code] ? t("cms.pages.missing") : changedTabs.has(code) ? t("cms.lifecycle.pendingShort") : page.published[code] ? t("cms.pages.live") : undefined} disabled={!draft.translations[code]} checked={chosen.includes(code)} onChange={(checked) => setChosen((current) => (checked ? [...current, code] : current.filter((item) => item !== code)))} />
              ))}
              <ActionButton
                action={(reason) => afterSave(() => publishPageAction(page.id, publishable, reason))}
                label={live.length ? t("cms.lifecycle.publishChanges") : t("admin.blog.publishNow")}
                icon={<Send className="size-4" aria-hidden="true" />}
                variant="primary"
                confirmTitle={t("cms.pages.publishTitle")}
                confirmBody={page.protected ? t("cms.pages.publishLegalBody") : t("cms.pages.publishBody", { languages: publishable.map((code) => LANGUAGE[code]).join(", ") })}
                reason={page.protected ? "required" : "optional"}
                successMessage={t("admin.blog.publishedToast")}
                disabled={!publishable.length || Boolean(slugTaken)}
              />
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {can.unpublish && live.length && !archived ? <ActionButton action={(reason) => unpublishPageAction(page.id, live, reason)} label={t("admin.blog.unpublish")} icon={<EyeOff className="size-4" aria-hidden="true" />} confirmTitle={t("cms.pages.unpublishTitle")} confirmBody={t("cms.pages.unpublishBody")} reason="required" variant="ghost" successMessage={t("admin.blog.unpublishedToast")} /> : null}
            {can.delete && !page.protected && !system && !archived ? <ActionButton action={(reason) => archivePageAction(page.id, reason)} label={t("cms.lifecycle.archive")} icon={<Archive className="size-4" aria-hidden="true" />} confirmTitle={t("cms.pages.archiveTitle")} confirmBody={t("cms.pages.archiveBody")} reason="required" variant="danger" successMessage={t("cms.pages.archived")} redirectTo="/admin/content" /> : null}
            {can.delete && archived ? <ActionButton action={(reason) => unarchivePageAction(page.id, reason)} label={t("cms.lifecycle.unarchive")} icon={<ArchiveRestore className="size-4" aria-hidden="true" />} confirmTitle={t("cms.lifecycle.unarchive")} reason="optional" successMessage={t("admin.blog.savedToast")} /> : null}
            {live.map((code) => (
              <a key={code} href={pagePath(page.publishedSlug ?? page.slug, code)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-small font-medium text-primary-strong underline">{t("cms.pages.viewLive", { language: LANGUAGE[code] })}</a>
            ))}
          </div>
        </section>

        <RevisionPanel
          revisions={revisions}
          canRestore={can.restore && !archived}
          load={async (revisionId) => {
            const outcome = await getPageRevisionAction(page.id, revisionId);
            if (!outcome.ok || !outcome.data) return null;
            const version = outcome.data.snapshot.translations[locale] ?? Object.values(outcome.data.snapshot.translations)[0];
            return version ? { title: version.title, document: version.document } : null;
          }}
          restore={(revisionId, reason) => restorePageRevisionAction(page.id, revisionId, reason)}
        />
      </aside>
    </div>
  );
}
