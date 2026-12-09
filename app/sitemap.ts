import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicBlogPosts } from "@/lib/api/admin";
import { getPublicPages } from "@/lib/api/cms";
import { getSitemapEntries } from "@/lib/api/seo";
import { SEO_LOCALES } from "@/lib/seo/locales";
import { languageAlternates } from "@/lib/seo/metadata";
import { toSitemap } from "@/lib/seo/sitemap";
import { absoluteUrl, localizedPath } from "@/lib/seo/urls";
import { SITEMAP_SEGMENTS, type SitemapSegment } from "@/types/seo";

/** One sitemap per segment: /sitemap/locations.xml, /sitemap/categories.xml, /sitemap/listings.xml, /sitemap/blog.xml, /sitemap/pages.xml. */
export async function generateSitemaps() {
  return [...SITEMAP_SEGMENTS.map((id) => ({ id })), { id: "blog" }, { id: "pages" }];
}

/** Published, indexable articles in English and Bangla (never drafts, scheduled-but-not-due, or noindex posts). */
async function blogSitemap(): Promise<MetadataRoute.Sitemap> {
  const urls: MetadataRoute.Sitemap = [];
  for (const locale of SEO_LOCALES) {
    for (const post of await getPublicBlogPosts(locale)) {
      if (!post.seo.robotsIndex || (post.seo.canonicalUrl && post.seo.canonicalUrl !== absoluteUrl(localizedPath(`/blog/${post.slug}`, locale)))) continue;
      const languages: Record<string, string> = {};
      for (const [code, slug] of Object.entries(post.translations)) {
        if (code === "en" || code === "bn") languages[code] = absoluteUrl(localizedPath(`/blog/${slug}`, code));
      }
      urls.push({ url: absoluteUrl(localizedPath(`/blog/${post.slug}`, locale)), lastModified: post.updatedAt, changeFrequency: "monthly", alternates: { languages } });
    }
    urls.push({ url: absoluteUrl(localizedPath("/blog", locale)), changeFrequency: "daily", alternates: { languages: languageAlternates("/blog", SEO_LOCALES) } });
  }
  return urls;
}

/** Published website pages (About, Contact, legal, custom), indexable ones only, with hreflang between their languages. */
async function pagesSitemap(): Promise<MetadataRoute.Sitemap> {
  const urls: MetadataRoute.Sitemap = [];
  for (const locale of SEO_LOCALES) {
    for (const page of await getPublicPages(locale)) {
      if (!page.translation.seo.robotsIndex) continue;
      const languages: Record<string, string> = {};
      for (const code of page.locales) languages[code] = absoluteUrl(localizedPath(`/pages/${page.slug}`, code));
      urls.push({ url: absoluteUrl(localizedPath(`/pages/${page.slug}`, locale)), lastModified: page.updatedAt, changeFrequency: "monthly", alternates: { languages } });
    }
  }
  return urls;
}

function isSegment(value: string): value is SitemapSegment {
  return SITEMAP_SEGMENTS.some((segment) => segment === value);
}

/** The /stays and /categories index pages, in English and Bangla. */
function indexPages(): MetadataRoute.Sitemap {
  return ["/stays", "/categories"].flatMap((path) =>
    SEO_LOCALES.map((locale) => ({
      url: absoluteUrl(localizedPath(path, locale)),
      changeFrequency: "weekly" as const,
      alternates: { languages: languageAlternates(path, SEO_LOCALES) },
    })),
  );
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  // Built on request from cached API data, so builds never call the API.
  await connection();
  const segment = await id;
  if (segment === "blog") return blogSitemap();
  if (segment === "pages") return pagesSitemap();
  if (!isSegment(segment)) return [];
  const entries = toSitemap(segment, await getSitemapEntries(segment));
  return segment === "locations" ? [...indexPages(), ...entries] : entries;
}
