import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleBody } from "@/components/blog/article-body";
import { RichContent } from "@/components/content/rich-content";
import { JsonLdScript } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { PublicPage } from "@/features/public/components/public-content";
import { getPublicBlogPost, getPublicBlogPosts } from "@/lib/api/admin";
import { dayOf } from "@/lib/admin/format";
import { parseArticle } from "@/lib/blog/markdown";
import { getPublicI18n } from "@/lib/i18n/server";
import { articleSchema, breadcrumbList, type JsonLd } from "@/lib/seo/json-ld";
import { SEO_DEFAULT_LOCALE, type SeoLocale } from "@/lib/seo/locales";
import { notFoundMetadata } from "@/lib/seo/metadata";
import { absoluteUrl, localizedPath, seoPaths } from "@/lib/seo/urls";
import type { PublicBlogPost } from "@/types/admin";

type Props = { params: Promise<{ slug: string }> };

function pathOf(post: Pick<PublicBlogPost, "slug">, locale: SeoLocale): string {
  return localizedPath(seoPaths.blogPost(post.slug), locale);
}

/** hreflang: this article and its published translations; x-default is the English version. */
function alternates(post: PublicBlogPost): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const [code, slug] of Object.entries(post.translations)) {
    if (code === "en" || code === "bn") languages[code] = absoluteUrl(pathOf({ slug }, code));
  }
  if (languages[SEO_DEFAULT_LOCALE]) languages["x-default"] = languages[SEO_DEFAULT_LOCALE];
  return languages;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { t, locale } = await getPublicI18n();
  const post = await getPublicBlogPost(slug, locale);
  if (!post) return notFoundMetadata(t("public.notFound"));
  const title = post.seo.metaTitle || post.title;
  const description = post.seo.metaDescription || post.excerpt;
  const url = post.seo.canonicalUrl || absoluteUrl(pathOf(post, locale));
  const image = post.seo.ogImage || post.featuredImage?.url || null;
  return {
    title: { absolute: `${title} · ${siteConfig.name}` },
    description,
    keywords: [post.seo.focusKeyword, ...post.seo.keywords].filter(Boolean),
    alternates: { canonical: url, languages: alternates(post) },
    openGraph: {
      type: "article",
      siteName: siteConfig.name,
      locale: `${locale}_BD`,
      title: post.seo.ogTitle || title,
      description: post.seo.ogDescription || description,
      url,
      images: image ? [{ url: image, alt: post.featuredImage?.alt ?? "" }] : undefined,
      publishedTime: post.publishedAt ?? post.publishAt ?? undefined,
      modifiedTime: post.updatedAt,
      authors: post.author ? [post.author.name] : undefined,
      tags: post.tags,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: post.seo.ogTitle || title, description: post.seo.ogDescription || description, images: image ? [image] : undefined },
    robots: { index: post.seo.robotsIndex, follow: post.seo.robotsFollow },
  };
}

async function Article({ params }: Props) {
  const { slug } = await params;
  const { t, format, locale } = await getPublicI18n();
  const [post, all] = await Promise.all([getPublicBlogPost(slug, locale), getPublicBlogPosts(locale)]);
  if (!post) notFound();
  const blocks = post.document ? [] : parseArticle(post.content);
  const path = pathOf(post, locale);
  const crumbs = [
    { name: t("public.crumbBlog"), path: localizedPath("/blog", locale) },
    { name: post.title, path },
  ];
  const chosen = post.relatedIds.map((id) => all.find((item) => item.id === id)).filter((item): item is PublicBlogPost => Boolean(item));
  const automatic = all.filter((item) => item.id !== post.id && !chosen.includes(item) && (item.categoryId === post.categoryId || item.tags.some((tag) => post.tags.includes(tag))));
  const related = [...chosen, ...automatic].slice(0, 3);
  const published = post.publishedAt ?? post.publishAt;
  const schema: JsonLd[] = [
    articleSchema({
      type: post.seo.schemaType,
      headline: post.seo.metaTitle || post.title,
      description: post.seo.metaDescription || post.excerpt,
      path,
      imageUrl: post.seo.ogImage || post.featuredImage?.url || null,
      datePublished: published,
      dateModified: post.updatedAt,
      authorName: post.author?.name ?? null,
      keywords: [post.seo.focusKeyword, ...post.seo.keywords].filter(Boolean),
      locale,
    }),
  ];
  if (post.seo.breadcrumbs) schema.push(breadcrumbList(crumbs));
  const body = (
    <article>
      <JsonLdScript data={schema} />
      {post.category ? <p className="text-small font-semibold text-primary-strong">{post.category.name[locale]}</p> : null}
      <h1 className="mt-1 text-display text-ink">{post.title}</h1>
      <p className="mt-3 text-small text-ink-subtle">
        {post.author ? `${t("public.byAuthor", { name: post.author.name })} · ` : ""}
        {published ? <time dateTime={published}>{format.date(dayOf(published), "long")}</time> : null}
      </p>
      {post.featuredImage?.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- CMS image URL; dimensions unknown
        <img src={post.featuredImage.url} alt={post.featuredImage.alt} className="mt-6 aspect-[2/1] w-full rounded-card bg-surface-subtle object-cover" fetchPriority="high" />
      ) : null}
      <div className="mt-8">
        {post.document ? <RichContent document={post.document} resolveHref={(href) => localizedPath(href, locale)} labels={{ tableOfContents: t("public.tableOfContents"), video: t("public.video") }} /> : <ArticleBody blocks={blocks} resolveHref={(href) => localizedPath(href, locale)} />}
      </div>
      {post.tags.length ? <p className="mt-8 text-small text-ink-subtle">{post.tags.map((tag) => `#${tag}`).join("  ")}</p> : null}
      {related.length ? (
        <section className="mt-12 border-t border-border pt-8">
          <h2 className="text-h3">{t("public.relatedArticles")}</h2>
          <ul className="mt-4 grid gap-3">
            {related.map((item) => (
              <li key={item.id}>
                <Link href={pathOf(item, locale)} className="font-medium underline-offset-2 hover:underline">{item.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
  return post.seo.breadcrumbs ? <PublicPage crumbs={crumbs}>{body}</PublicPage> : <main className="mx-auto max-w-3xl px-4 py-10">{body}</main>;
}

export default function BlogPostPage({ params }: Props) {
  return (
    <Suspense>
      <Article params={params} />
    </Suspense>
  );
}
