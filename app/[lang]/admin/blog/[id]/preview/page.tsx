import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { RichContent } from "@/components/content/rich-content";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { markdownToDocument } from "@/lib/content/outline";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("cms.lifecycle.previewDraft"), robots: { index: false, follow: false } };
}

/** The working copy of an article, as readers would see it once published. Staff only; never cached publicly. */
async function ArticlePreviewPage({ params }: DetailPageProps) {
  const { allowed } = await staffWith("blog.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t }, post] = await Promise.all([getI18n(), adminApi().blog.get(id)]);
  if (!post) return <NotFoundPanel />;
  return (
    <>
      <PageHeader back={{ href: `/admin/blog/${id}`, label: t("admin.blog.editArticle") }} title={t("cms.lifecycle.previewDraft")} description={t("cms.lifecycle.previewNotice")} />
      <article lang={post.locale} className="mx-auto w-full max-w-3xl rounded-card border border-border/80 bg-surface px-5 py-8 shadow-card desktop:px-10">
        {post.featuredImage?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- media library image
          <img src={post.featuredImage.url} alt={post.featuredImage.alt} className="mb-6 aspect-[2/1] w-full rounded-card bg-surface-subtle object-cover" />
        ) : null}
        <h1 className="text-display text-ink">{post.title}</h1>
        {post.excerpt ? <p className="mt-3 text-[18px] text-ink-subtle">{post.excerpt}</p> : null}
        <div className="mt-8">
          <RichContent document={post.document ?? markdownToDocument(post.content)} labels={{ tableOfContents: t("editor.toc.title"), video: t("editor.block.youtube") }} />
        </div>
      </article>
    </>
  );
}

export default adminPage(ArticlePreviewPage);
