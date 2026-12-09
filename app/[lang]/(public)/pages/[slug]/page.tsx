import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichContent } from "@/components/content/rich-content";
import { JsonLdScript } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { PublicPage } from "@/features/public/components/public-content";
import { getPublicPage } from "@/lib/api/cms";
import { dayOf } from "@/lib/admin/format";
import { getPublicI18n } from "@/lib/i18n/server";
import { breadcrumbList } from "@/lib/seo/json-ld";
import { SEO_DEFAULT_LOCALE } from "@/lib/seo/locales";
import { notFoundMetadata } from "@/lib/seo/metadata";
import { absoluteUrl, localizedPath, seoPaths } from "@/lib/seo/urls";
import type { PublicContentPage } from "@/types/cms";

type Props = { params: Promise<{ slug: string }> };

/** hreflang between the published languages of a page; x-default is English. */
function alternates(page: PublicContentPage): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const code of page.locales) languages[code] = absoluteUrl(localizedPath(seoPaths.page(page.slug), code));
  if (languages[SEO_DEFAULT_LOCALE]) languages["x-default"] = languages[SEO_DEFAULT_LOCALE];
  return languages;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { t, locale } = await getPublicI18n();
  const page = await getPublicPage(slug, locale);
  if (!page) return notFoundMetadata(t("public.notFound"));
  const { title, summary, seo } = page.translation;
  const url = absoluteUrl(localizedPath(seoPaths.page(page.slug), locale));
  const metaTitle = seo.metaTitle || title;
  const description = seo.metaDescription || summary;
  return {
    title: { absolute: `${metaTitle} · ${siteConfig.name}` },
    description,
    alternates: { canonical: url, languages: alternates(page) },
    openGraph: { type: "website", siteName: siteConfig.name, locale: `${locale}_BD`, title: metaTitle, description, url, images: seo.ogImage ? [{ url: seo.ogImage }] : undefined },
    twitter: { card: seo.ogImage ? "summary_large_image" : "summary", title: metaTitle, description, images: seo.ogImage ? [seo.ogImage] : undefined },
    robots: { index: seo.robotsIndex, follow: true },
  };
}

/** A published website page (About, Contact, legal, custom). Drafts never reach this route. */
async function WebsitePage({ params }: Props) {
  const { slug } = await params;
  const { t, format, locale } = await getPublicI18n();
  const page = await getPublicPage(slug, locale);
  if (!page) notFound();
  const path = localizedPath(seoPaths.page(page.slug), locale);
  const crumbs = [{ name: page.translation.title, path }];
  return (
    <PublicPage crumbs={crumbs}>
      <article lang={locale}>
        <JsonLdScript data={[breadcrumbList(crumbs)]} />
        <h1 className="text-display text-ink">{page.translation.title}</h1>
        {page.translation.summary ? <p className="mt-3 text-[18px] text-ink-subtle">{page.translation.summary}</p> : null}
        <p className="mt-3 text-small text-ink-subtle">{t("public.lastUpdated", { date: format.date(dayOf(page.updatedAt), "long") })}</p>
        <div className="mt-8">
          <RichContent document={page.translation.document} resolveHref={(href) => localizedPath(href, locale)} labels={{ tableOfContents: t("public.tableOfContents"), video: t("public.video") }} />
        </div>
      </article>
    </PublicPage>
  );
}

export default function StaticPage({ params }: Props) {
  return (
    <Suspense>
      <WebsitePage params={params} />
    </Suspense>
  );
}
