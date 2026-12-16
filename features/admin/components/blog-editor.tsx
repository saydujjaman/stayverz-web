"use client";

import { Archive, CalendarClock, Eye, ExternalLink, PenLine, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { CheckboxField, SelectField, TextareaField, Toggle } from "@/components/admin/form-controls";
import { MediaField } from "@/components/cms/media-field";
import { RevisionPanel } from "@/components/cms/revision-panel";
import { SaveStatus } from "@/components/cms/save-status";
import { RichContent } from "@/components/content/rich-content";
import { LazyRichEditor } from "@/components/editor/lazy-editor";
import { useAutosave, type SaveOutcome } from "@/components/editor/use-autosave";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getArticleRevisionAction, restoreArticleRevisionAction } from "@/features/cms/actions";
import { slugify } from "@/lib/admin/format";
import { draftToDocument } from "@/lib/content/ai-draft";
import { documentToBlocks, markdownToDocument } from "@/lib/content/outline";
import { META_DESCRIPTION_RANGE, META_TITLE_RANGE, seoReport } from "@/lib/blog/seo-score";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { BlogPostInput, BlogStatus, BlogTaxonomy } from "@/types/admin";
import type { ContentDocument, RevisionSummary } from "@/types/cms";
import { checkSlugAction, saveBlogPostAction, setBlogStatusAction } from "../actions";
import { BlogAiWriter } from "./blog-ai-writer";

export interface LinkTarget {
  id: string;
  title: string;
  path: string;
  locale: "en" | "bn" | "any";
}

export interface BlogPermissions {
  edit: boolean;
  publish: boolean;
  unpublish: boolean;
  archive: boolean;
  restore: boolean;
}

interface BlogEditorProps {
  postId: string | null;
  initial: BlogPostInput;
  status: BlogStatus;
  publishAt: string | null;
  version: number;
  hasUnpublishedChanges: boolean;
  taxonomy: BlogTaxonomy;
  /** Other articles (related picker) and public pages (internal link picker). */
  linkTargets: LinkTarget[];
  siteUrl: string;
  can: BlogPermissions;
  revisions: RevisionSummary[];
}

const STATUS_TONE: Record<BlogStatus, "success" | "teal" | "neutral" | "warning" | "danger"> = { published: "success", scheduled: "teal", draft: "neutral", unpublished: "warning", archived: "danger" };

function Counter({ length, range }: { length: number; range: readonly [number, number] }) {
  const ok = length >= range[0] && length <= range[1];
  return <span className={cn("tabular-nums", ok ? "text-success" : length ? "text-warning" : "text-ink-subtle")}>{length} / {range[0]}–{range[1]}</span>;
}

/** Articles saved before the rich editor open as a migrated document; nothing changes until a save. */
function withDocument(input: BlogPostInput): BlogPostInput & { document: ContentDocument } {
  return { ...input, document: input.document ?? markdownToDocument(input.content), content: input.document ? input.content : "" };
}

export function BlogEditor({ postId, initial, status, publishAt, version, hasUnpublishedChanges, taxonomy, linkTargets, siteUrl, can, revisions }: BlogEditorProps) {
  const { t, format } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [post, setPost] = useState(() => withDocument(initial));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [slugTouched, setSlugTouched] = useState(Boolean(postId));
  const [slugCheck, setSlugCheck] = useState<{ slug: string; locale: string; available: boolean } | null>(null);
  const [tagText, setTagText] = useState("");
  const [keywordText, setKeywordText] = useState(initial.seo.keywords.join(", "));
  const [scheduleAt, setScheduleAt] = useState(publishAt ? publishAt.slice(0, 16) : "");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, startBusy] = useTransition();
  // web Sprint 14: bumped when "Write with AI" replaces the article, so the editor opens the new document
  const [editorKey, setEditorKey] = useState(0);
  const editable = postId ? can.edit : true;

  const slugAvailable = slugCheck && slugCheck.slug === post.slug && slugCheck.locale === post.locale ? slugCheck.available : null;
  const blocks = useMemo(() => documentToBlocks(post.document), [post.document]);
  const report = useMemo(() => seoReport(post, { slugAvailable }, blocks), [post, slugAvailable, blocks]);
  const set = <K extends keyof BlogPostInput>(key: K, value: BlogPostInput[K]) => setPost((current) => ({ ...current, [key]: value }));
  const setSeo = <K extends keyof BlogPostInput["seo"]>(key: K, value: BlogPostInput["seo"][K]) => setPost((current) => ({ ...current, seo: { ...current.seo, [key]: value } }));
  const publicPath = `${post.locale === "bn" ? "/bn" : ""}/blog/${post.slug}`;
  const payload = useMemo(() => ({ ...post, seo: { ...post.seo, keywords: keywordText.split(",").map((item) => item.trim()).filter(Boolean) } }), [post, keywordText]);

  const saveDraft = useCallback(
    async (value: BlogPostInput, baseVersion: number, autosave: boolean): Promise<SaveOutcome> => {
      if (!postId) return { ok: false, conflict: false, message: "" };
      const outcome = await saveBlogPostAction(postId, value, { baseVersion, autosave });
      if (outcome.ok) {
        setFieldErrors({});
        return { ok: true, version: outcome.data.version, updatedAt: outcome.data.updatedAt };
      }
      setFieldErrors(outcome.fieldErrors ?? {});
      return { ok: false, conflict: outcome.fieldErrors?.version === "stale", message: outcome.message };
    },
    [postId],
  );
  // Autosave runs for existing articles only; a new article is created by the first explicit save.
  const autosave = useAutosave({ value: payload, version, enabled: Boolean(postId) && can.edit, save: saveDraft });

  useEffect(() => {
    const slug = post.slug;
    const locale = post.locale;
    if (!slug) return;
    const timer = window.setTimeout(async () => {
      const outcome = await checkSlugAction(slug, locale, postId);
      if (outcome.ok) setSlugCheck({ slug, locale, available: outcome.data });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [post.slug, post.locale, postId]);

  const run = (next: BlogStatus | "save") => {
    if (next === "scheduled" && new Date(scheduleAt).getTime() < Date.now()) {
      setError(t("admin.blog.schedulePast"));
      return;
    }
    startBusy(async () => {
      setError(null);
      let id = postId;
      if (!id) {
        const created = await saveBlogPostAction(null, payload);
        if (!created.ok) {
          setError(created.message);
          setFieldErrors(created.fieldErrors ?? {});
          return;
        }
        id = created.data.id;
      } else if (!(await autosave.flush())) {
        setError(autosave.error ?? t("cms.save.failed"));
        return;
      }
      if (next !== "save") {
        const outcome = await setBlogStatusAction(id, next, next === "scheduled" ? new Date(scheduleAt).toISOString() : null, "");
        if (!outcome.ok) {
          setError(outcome.message);
          return;
        }
      }
      notify({ tone: "success", message: t(next === "published" ? "admin.blog.publishedToast" : next === "scheduled" ? "admin.blog.scheduledToast" : next === "unpublished" ? "admin.blog.unpublishedToast" : "admin.blog.savedToast") });
      if (!postId) router.push(`/admin/blog/${id}`);
      else router.refresh();
    });
  };

  const sameLanguage = linkTargets.filter((target) => target.locale === "any" || target.locale === post.locale);
  const related = linkTargets.filter((target) => target.locale === post.locale && target.id.startsWith("post"));
  const scoreTone = report.score >= 80 ? "success" : report.score >= 50 ? "warning" : "danger";
  const live = status === "published" || status === "scheduled";

  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-6">
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div className="grid gap-4">
            <Input
              label={t("admin.blog.articleTitle")}
              value={post.title}
              disabled={!editable}
              onChange={(event) => {
                const title = event.target.value;
                setPost((current) => ({ ...current, title, slug: slugTouched ? current.slug : slugify(title) }));
              }}
              error={fieldErrors.title}
              maxLength={140}
            />
            <div>
              <Input
                label={t("admin.blog.slug")}
                value={post.slug}
                disabled={!editable}
                onChange={(event) => {
                  setSlugTouched(true);
                  set("slug", event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                }}
                error={fieldErrors.slug ?? (slugAvailable === false ? t("admin.blog.slugTaken") : undefined)}
                helper={`${siteUrl}${publicPath}`}
              />
              {slugAvailable ? <p className="mt-1 text-caption text-success">{t("admin.blog.slugAvailable")}</p> : null}
            </div>
            <TextareaField ai="blog" label={t("admin.blog.excerpt")} value={post.excerpt} disabled={!editable} onChange={(event) => set("excerpt", event.target.value)} rows={2} maxLength={300} helper={t("admin.blog.excerptHelp")} error={fieldErrors.excerpt} />
          </div>
        </section>

        <section className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" className="flex gap-1 rounded-control bg-surface-subtle p-1">
              {(["write", "preview"] as const).map((value) => (
                <button key={value} role="tab" type="button" aria-selected={tab === value} onClick={() => setTab(value)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-small font-medium", tab === value ? "bg-surface text-ink shadow-card" : "text-ink-secondary hover:text-ink")}>
                  {value === "write" ? <PenLine className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                  {t(value === "write" ? "admin.blog.write" : "admin.blog.preview")}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-3">
              <BlogAiWriter
                locale={post.locale === "bn" ? "bn" : "en"}
                title={post.title}
                keywords={keywordText}
                hasContent={report.words > 0}
                disabled={!editable}
                onDraft={(draft) => {
                  // the article is replaced; the title, excerpt, SEO texts and tags are filled only where empty
                  const labels = post.locale === "bn" ? { image: t("admin.blogAi.imageLabel"), alt: t("admin.blogAi.altLabel") } : { image: "Image placeholder", alt: "Alt text" };
                  setPost((current) => {
                    const title = current.title || draft.title;
                    return {
                      ...current,
                      title,
                      slug: slugTouched ? current.slug : slugify(title),
                      excerpt: current.excerpt || draft.excerpt,
                      tags: [...new Set([...current.tags, ...draft.tags])],
                      seo: { ...current.seo, metaTitle: current.seo.metaTitle || draft.seoTitle, metaDescription: current.seo.metaDescription || draft.seoDescription },
                      document: draftToDocument(draft.blocks, labels),
                    };
                  });
                  setEditorKey((k) => k + 1);
                  setTab("write");
                  notify({ tone: "success", message: t("admin.blogAi.done") });
                }}
              />
              <span className="text-caption text-ink-subtle">{t("admin.blog.wordCount", { count: format.number(report.words) })}</span>
            </span>
          </div>
          {tab === "write" ? (
            <LazyRichEditor key={editorKey} value={post.document} onChange={(document) => setPost((current) => ({ ...current, document }))} preset="article" label={t("admin.blog.content")} placeholder={t("admin.blog.contentPlaceholder")} editable={editable} linkTargets={sameLanguage.map((target) => ({ title: target.title, path: target.path }))} lang={post.locale} />
          ) : (
            <article lang={post.locale} className="rounded-card border border-border/80 bg-surface px-5 py-6 shadow-card desktop:px-10">
              {post.featuredImage?.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- preview of a media library image
                <img src={post.featuredImage.url} alt={post.featuredImage.alt} className="mb-6 aspect-[2/1] w-full rounded-card bg-surface-subtle object-cover" />
              ) : null}
              <h1 className="text-display text-ink">{post.title || t("admin.blog.untitled")}</h1>
              {post.excerpt ? <p className="mt-3 text-[18px] text-ink-subtle">{post.excerpt}</p> : null}
              <div className="mt-8">
                <RichContent document={post.document} labels={{ tableOfContents: t("editor.toc.title"), video: t("editor.block.youtube") }} />
              </div>
            </article>
          )}
          {fieldErrors.document ? <p role="alert" className="text-caption text-danger">{fieldErrors.document}</p> : null}
        </section>

        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.seoTitle")}</h2>
          <p className="mt-0.5 text-small text-ink-subtle">{t("admin.blog.seoHelp")}</p>
          <div className="mt-4 rounded-tile border border-border p-4" aria-label={t("admin.blog.searchPreview")}>
            <p className="text-caption text-ink-subtle">{t("admin.blog.searchPreview")}</p>
            <p className="mt-1 truncate text-caption text-success">{post.seo.canonicalUrl || `${siteUrl}${publicPath}`}</p>
            <p className="truncate text-[18px] leading-6 text-info">{post.seo.metaTitle || post.title || t("admin.blog.untitled")}</p>
            <p className="line-clamp-2 text-small text-ink-secondary">{post.seo.metaDescription || post.excerpt || t("admin.blog.noDescription")}</p>
          </div>
          <fieldset disabled={!editable} className="mt-4 grid gap-4">
            <Input label={t("admin.blog.metaTitle")} value={post.seo.metaTitle} onChange={(event) => setSeo("metaTitle", event.target.value)} placeholder={post.title} helper={<Counter length={(post.seo.metaTitle || post.title).length} range={META_TITLE_RANGE} />} error={fieldErrors["seo.metaTitle"]} />
            <TextareaField ai="blog" label={t("admin.blog.metaDescription")} value={post.seo.metaDescription} onChange={(event) => setSeo("metaDescription", event.target.value)} rows={3} placeholder={post.excerpt} helper={<Counter length={(post.seo.metaDescription || post.excerpt).length} range={META_DESCRIPTION_RANGE} />} error={fieldErrors["seo.metaDescription"]} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t("admin.blog.focusKeyword")} value={post.seo.focusKeyword} onChange={(event) => setSeo("focusKeyword", event.target.value)} />
              <Input label={t("admin.blog.keywords")} value={keywordText} onChange={(event) => setKeywordText(event.target.value)} helper={t("admin.blog.keywordsHelp")} />
            </div>
            <Input label={t("admin.blog.canonical")} value={post.seo.canonicalUrl} onChange={(event) => setSeo("canonicalUrl", event.target.value)} placeholder={`${siteUrl}${publicPath}`} helper={t("admin.blog.canonicalHelp")} error={fieldErrors["seo.canonicalUrl"]} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t("admin.blog.ogTitle")} value={post.seo.ogTitle} onChange={(event) => setSeo("ogTitle", event.target.value)} placeholder={post.seo.metaTitle || post.title} />
              <Input label={t("admin.blog.ogImage")} value={post.seo.ogImage} onChange={(event) => setSeo("ogImage", event.target.value)} placeholder={post.featuredImage?.url || "https://"} error={fieldErrors["seo.ogImage"]} />
            </div>
            <MediaField label={t("cms.fields.ogImagePick")} helper={t("cms.fields.ogImageHelp")} url={post.seo.ogImage} disabled={!editable} onChange={(media) => setSeo("ogImage", media ? new URL(media.url, siteUrl).toString() : "")} />
            <TextareaField ai="blog" label={t("admin.blog.ogDescription")} value={post.seo.ogDescription} onChange={(event) => setSeo("ogDescription", event.target.value)} rows={2} placeholder={post.seo.metaDescription || post.excerpt} />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t("admin.blog.schemaType")} value={post.seo.schemaType} onChange={(event) => setSeo("schemaType", (["BlogPosting", "Article", "NewsArticle"] as const).find((item) => item === event.target.value) ?? "BlogPosting")} options={[{ value: "BlogPosting", label: "BlogPosting" }, { value: "Article", label: "Article" }, { value: "NewsArticle", label: "NewsArticle" }]} helper={t("admin.blog.schemaHelp")} />
              <div className="grid content-start gap-2 pt-1">
                <Toggle label={t("admin.blog.robotsIndex")} checked={post.seo.robotsIndex} onChange={(value) => setSeo("robotsIndex", value)} />
                <Toggle label={t("admin.blog.robotsFollow")} checked={post.seo.robotsFollow} onChange={(value) => setSeo("robotsFollow", value)} />
                <Toggle label={t("admin.blog.breadcrumbs")} checked={post.seo.breadcrumbs} onChange={(value) => setSeo("breadcrumbs", value)} />
              </div>
            </div>
          </fieldset>
        </section>
      </div>

      <aside className="grid content-start gap-6">
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.publishing")}</h2>
            <Badge tone={STATUS_TONE[status]}>{t(`admin.status.${status}`)}</Badge>
          </div>
          {status === "scheduled" && publishAt ? <p className="mt-1 text-caption text-ink-subtle">{t("admin.blog.scheduledFor", { when: new Date(publishAt).toLocaleString() })}</p> : null}
          {postId && live && hasUnpublishedChanges ? <p className="mt-2 rounded-sm bg-warning-tint px-2 py-1.5 text-caption text-warning">{t("cms.lifecycle.pendingChanges")}</p> : null}
          {postId ? <div className="mt-3"><SaveStatus state={autosave.state} savedAt={autosave.savedAt} error={autosave.error} onRetry={() => void autosave.flush()} /></div> : null}
          <div className="mt-4 grid gap-2">
            {editable && status !== "archived" ? <Button variant="secondary" loading={busy} onClick={() => run("save")}>{t("admin.blog.saveDraft")}</Button> : null}
            {can.publish && status !== "archived" ? <Button loading={busy} onClick={() => run("published")} disabled={slugAvailable === false}>{live ? t("cms.lifecycle.publishChanges") : t("admin.blog.publishNow")}</Button> : null}
            {can.unpublish && live && postId ? <Button variant="ghost" loading={busy} onClick={() => run("unpublished")}>{t("admin.blog.unpublish")}</Button> : null}
            {postId ? <ButtonLink href={`/admin/blog/${postId}/preview`} variant="ghost" size="sm" leadingIcon={<Eye className="size-4" aria-hidden="true" />} target="_blank">{t("cms.lifecycle.previewDraft")}</ButtonLink> : null}
          </div>
          {can.publish ? null : <p className="mt-3 text-caption text-ink-subtle">{t("admin.blog.noPublishPermission")}</p>}
          <div className={cn("mt-4 grid gap-2 border-t border-border pt-4", (!can.publish || status === "archived") && "hidden")}>
            <label htmlFor="schedule-at" className="text-small font-semibold text-ink">{t("admin.blog.schedule")}</label>
            <input id="schedule-at" type="datetime-local" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} className="h-10 rounded-sm border border-border px-3 text-small" />
            <Button variant="secondary" size="sm" leadingIcon={<CalendarClock className="size-4" aria-hidden="true" />} loading={busy} disabled={!scheduleAt} onClick={() => run("scheduled")}>{t("admin.blog.scheduleButton")}</Button>
          </div>
          {error ? <p role="alert" className="mt-3 text-small text-danger">{error}</p> : null}
          {postId ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              {status === "published" ? <a href={publicPath} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-small font-medium text-primary-strong underline">{t("admin.blog.viewLive")}<ExternalLink className="size-3.5" aria-hidden="true" /></a> : <span />}
              {can.archive && status !== "archived" ? <ActionButton action={(reason) => setBlogStatusAction(postId, "archived", null, reason)} label={t("cms.lifecycle.archive")} icon={<Archive className="size-4" aria-hidden="true" />} confirmTitle={t("admin.blog.deleteTitle")} confirmBody={t("cms.lifecycle.archiveArticleBody")} reason="required" variant="danger" successMessage={t("admin.blog.deletedToast")} redirectTo="/admin/blog" /> : null}
              {can.archive && status === "archived" ? <ActionButton action={(reason) => setBlogStatusAction(postId, "draft", null, reason)} label={t("cms.lifecycle.unarchive")} confirmTitle={t("cms.lifecycle.unarchive")} reason="optional" successMessage={t("admin.blog.savedToast")} /> : null}
            </div>
          ) : null}
        </section>

        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.seoScore")}</h2>
            <span className={cn("text-[22px] font-bold tabular-nums", scoreTone === "success" ? "text-success" : scoreTone === "warning" ? "text-warning" : "text-danger")}>{report.score}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
            <div className={cn("h-full rounded-full", scoreTone === "success" ? "bg-success-bright" : scoreTone === "warning" ? "bg-warning" : "bg-danger")} style={{ width: `${report.score}%` }} />
          </div>
          <ul className="mt-4 grid gap-2">
            {report.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-2 text-small">
                <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", check.level === "good" ? "bg-success-bright" : check.level === "warn" ? "bg-warning" : "bg-danger")} />
                <span className={check.level === "good" ? "text-ink-secondary" : "text-ink"}>
                  <span className="sr-only">{t(`admin.blog.level.${check.level}`)}: </span>
                  {t(`admin.blog.check.${check.id}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.settings")}</h2>
          <Toggle label={t("cms.fields.featured")} description={t("cms.fields.featuredHelp")} checked={post.featured} onChange={(value) => set("featured", value)} />
          <SelectField label={t("admin.blog.language")} value={post.locale} onChange={(event) => set("locale", event.target.value === "bn" ? "bn" : "en")} options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }]} helper={t("admin.blog.languageHelp")} />
          <Input label={t("admin.blog.translationKey")} value={post.translationKey} onChange={(event) => set("translationKey", slugify(event.target.value))} helper={t("admin.blog.translationKeyHelp")} error={fieldErrors.translationKey} />
          <SelectField label={t("admin.blog.category")} value={post.categoryId} onChange={(event) => set("categoryId", event.target.value)} options={taxonomy.categories.map((category) => ({ value: category.id, label: category.name[post.locale] }))} error={fieldErrors.categoryId} />
          <SelectField label={t("admin.blog.author")} value={post.authorId} onChange={(event) => set("authorId", event.target.value)} options={taxonomy.authors.map((author) => ({ value: author.id, label: author.name }))} error={fieldErrors.authorId} />
          <div>
            <Input
              label={t("admin.blog.tags")}
              value={tagText}
              onChange={(event) => setTagText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== ",") return;
                event.preventDefault();
                const value = tagText.trim().toLowerCase();
                if (value && !post.tags.includes(value)) set("tags", [...post.tags, value]);
                setTagText("");
              }}
              helper={t("admin.blog.tagsHelp")}
              list="known-tags"
            />
            <datalist id="known-tags">{taxonomy.tags.map((tag) => <option key={tag} value={tag} />)}</datalist>
            {post.tags.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {post.tags.map((tag) => (
                  <li key={tag}>
                    <button type="button" onClick={() => set("tags", post.tags.filter((item) => item !== tag))} className="rounded-full bg-surface-subtle px-2.5 py-1 text-caption text-ink-secondary hover:bg-danger-tint hover:text-danger" aria-label={t("admin.blog.removeTag", { tag })}>
                      {tag} ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </fieldset>

        <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink"><Star className="size-4 text-ink-subtle" aria-hidden="true" />{t("admin.blog.featuredImage")}</h2>
          <MediaField label={t("cms.fields.heroImage")} helper={t("cms.fields.heroHelp")} url={post.featuredImage?.url ?? ""} disabled={!editable} onChange={(media) => set("featuredImage", media ? { url: media.url, alt: post.featuredImage?.alt || media.alt, mediaId: media.id } : null)} />
          <Input label={t("admin.blog.imageAlt")} value={post.featuredImage?.alt ?? ""} onChange={(event) => post.featuredImage && set("featuredImage", { ...post.featuredImage, alt: event.target.value })} disabled={!post.featuredImage} helper={t("admin.blog.imageAltHelp")} error={fieldErrors["featuredImage.alt"]} />
        </fieldset>

        <section className="grid gap-3 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.related")}</h2>
          <p className="text-caption text-ink-subtle">{t("admin.blog.relatedHelp")}</p>
          {related.filter((target) => target.id !== postId).length === 0 ? <p className="text-small text-ink-subtle">{t("admin.blog.noRelated")}</p> : null}
          {related
            .filter((target) => target.id !== postId)
            .map((target) => (
              <CheckboxField key={target.id} label={target.title} disabled={!editable} checked={post.relatedIds.includes(target.id)} onChange={(checked) => set("relatedIds", checked ? [...post.relatedIds, target.id].slice(0, 6) : post.relatedIds.filter((item) => item !== target.id))} />
            ))}
        </section>

        {postId ? (
          <RevisionPanel
            revisions={revisions}
            canRestore={can.restore}
            load={async (revisionId) => {
              const outcome = await getArticleRevisionAction(postId, revisionId);
              if (!outcome.ok || !outcome.data) return null;
              const snapshot = outcome.data.snapshot;
              return { title: snapshot.title, document: snapshot.document ?? markdownToDocument(snapshot.content) };
            }}
            restore={(revisionId, reason) => restoreArticleRevisionAction(postId, revisionId, reason)}
          />
        ) : null}
      </aside>
    </div>
  );
}
