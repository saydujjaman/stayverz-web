import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicPage } from "@/features/public/components/public-content";
import { getPublicBlogPosts } from "@/lib/api/admin";
import { dayOf } from "@/lib/admin/format";
import { getPublicI18n } from "@/lib/i18n/server";
import { SEO_LOCALES } from "@/lib/seo/locales";
import { pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getPublicI18n();
  return pageMetadata({ title: t("public.blogTitle"), description: t("public.blogDescription"), path: "/blog", locale, locales: SEO_LOCALES });
}

async function ArticleList() {
  // Rendered on request from cached data, so builds never call the API. Drafts are never returned.
  await connection();
  const { t, format, locale } = await getPublicI18n();
  const posts = await getPublicBlogPosts(locale);
  if (posts.length === 0) return <p>{t("public.noArticles")}</p>;
  return (
    <ul className="mt-6 grid gap-8">
      {posts.map((post) => (
        <li key={post.id}>
          <article>
            <h2 className="text-h3">
              <Link href={localizedPath(seoPaths.blogPost(post.slug), locale)}>{post.title}</Link>
            </h2>
            <p className="text-small text-ink-subtle">
              {post.category ? `${post.category.name[locale]} · ` : ""}
              {post.publishedAt || post.publishAt ? <time dateTime={post.publishedAt ?? post.publishAt ?? undefined}>{format.date(dayOf(post.publishedAt ?? post.publishAt ?? ""), "dayMonthYear")}</time> : null}
            </p>
            {post.excerpt ? <p className="mt-1">{post.excerpt}</p> : null}
          </article>
        </li>
      ))}
    </ul>
  );
}

export default async function BlogIndexPage() {
  const { t, locale } = await getPublicI18n();
  return (
    <PublicPage crumbs={[{ name: t("public.crumbBlog"), path: localizedPath("/blog", locale) }]}>
      <h1>{t("public.blogTitle")}</h1>
      <p>{t("public.blogDescription")}</p>
      <Suspense>
        <ArticleList />
      </Suspense>
    </PublicPage>
  );
}
