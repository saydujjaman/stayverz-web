import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { RichContent } from "@/components/content/rich-content";
import { cmsApi } from "@/lib/api/cms";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("cms.lifecycle.previewDraft"), robots: { index: false, follow: false } };
}

/** The draft of one language of a page. Staff only; the public route never reads drafts. */
async function PagePreview({ params, searchParams }: DetailPageProps) {
  const { allowed } = await staffWith("pages.view");
  if (!allowed) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [{ t }, page] = await Promise.all([getI18n(), cmsApi().pages.get(id)]);
  if (!page) return <NotFoundPanel />;
  const locale = query.lang === "bn" ? "bn" : "en";
  const translation = page.draft.translations[locale] ?? page.draft.translations.en ?? page.draft.translations.bn;
  if (!translation) return <NotFoundPanel />;
  return (
    <>
      <PageHeader back={{ href: `/admin/content/${id}`, label: t("cms.pages.edit") }} title={t("cms.lifecycle.previewDraft")} description={t("cms.lifecycle.previewNotice")} />
      <article lang={locale} className="mx-auto w-full max-w-3xl rounded-card border border-border/80 bg-surface px-5 py-8 shadow-card desktop:px-10">
        <h1 className="text-display text-ink">{translation.title}</h1>
        {translation.summary ? <p className="mt-3 text-[18px] text-ink-subtle">{translation.summary}</p> : null}
        <div className="mt-8">
          <RichContent document={translation.document} labels={{ tableOfContents: t("editor.toc.title"), video: t("editor.block.youtube") }} />
        </div>
      </article>
    </>
  );
}

export default adminPage(PagePreview);
