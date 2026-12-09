import { slugify, SLUG_PATTERN } from "@/lib/admin/format";
import type { BlogPostInput } from "@/types/admin";
import { blockText, linksOf, parseArticle, wordCount, type Block } from "./markdown";

export const META_TITLE_RANGE = [30, 60] as const;
export const META_DESCRIPTION_RANGE = [120, 160] as const;

export type SeoCheckId =
  | "titleLength"
  | "descriptionLength"
  | "keywordSet"
  | "keywordInTitle"
  | "keywordInDescription"
  | "keywordInSlug"
  | "keywordInIntro"
  | "keywordInHeading"
  | "contentLength"
  | "hasHeadings"
  | "imageAlt"
  | "featuredImage"
  | "internalLinks"
  | "slug"
  | "excerpt";

export interface SeoCheck {
  id: SeoCheckId;
  level: "good" | "warn" | "bad";
}

export interface SeoReport {
  score: number;
  checks: SeoCheck[];
  words: number;
  internalLinks: number;
}

const has = (text: string, keyword: string) => keyword !== "" && text.toLowerCase().includes(keyword.toLowerCase());

/** Live SEO checklist for the editor. Pure, so the same rules can run on the server. */
export function seoReport(post: BlogPostInput, options: { slugAvailable: boolean | null }, blocks: Block[] = parseArticle(post.content)): SeoReport {
  const title = post.seo.metaTitle || post.title;
  const description = post.seo.metaDescription || post.excerpt;
  const keyword = post.seo.focusKeyword.trim();
  const words = wordCount(blocks);
  const links = linksOf(blocks);
  const internal = links.filter((href) => href.startsWith("/")).length;
  const firstParagraph = blocks.find((block) => block.kind === "paragraph");
  const headings = blocks.filter((block) => block.kind === "heading");
  const images = blocks.filter((block) => block.kind === "image");
  const keywordSlug = slugify(keyword);
  const within = (length: number, [min, max]: readonly [number, number]) => (length >= min && length <= max ? "good" : length === 0 ? "bad" : "warn");
  const yes = (condition: boolean, otherwise: "warn" | "bad" = "bad") => (condition ? "good" : otherwise);

  const checks: SeoCheck[] = [
    { id: "titleLength", level: within(title.length, META_TITLE_RANGE) },
    { id: "descriptionLength", level: within(description.length, META_DESCRIPTION_RANGE) },
    { id: "keywordSet", level: yes(keyword !== "") },
    { id: "keywordInTitle", level: yes(has(title, keyword)) },
    { id: "keywordInDescription", level: yes(has(description, keyword), "warn") },
    // Non-Latin keywords (Bangla) cannot appear in a Latin slug: not counted against the article.
    { id: "keywordInSlug", level: keywordSlug === "" ? (keyword ? "good" : "bad") : yes(post.slug.includes(keywordSlug), "warn") },
    { id: "keywordInIntro", level: yes(firstParagraph ? has(blockText(firstParagraph), keyword) : false, "warn") },
    { id: "keywordInHeading", level: yes(headings.some((block) => has(blockText(block), keyword)), "warn") },
    { id: "contentLength", level: words >= 600 ? "good" : words >= 300 ? "warn" : "bad" },
    { id: "hasHeadings", level: yes(headings.some((block) => block.kind === "heading" && block.level === 2)) },
    { id: "imageAlt", level: yes(images.every((block) => block.kind === "image" && block.alt.trim() !== "") && (!post.featuredImage || post.featuredImage.alt.trim() !== "")) },
    { id: "featuredImage", level: yes(Boolean(post.featuredImage?.url), "warn") },
    { id: "internalLinks", level: yes(internal > 0, "warn") },
    { id: "slug", level: yes(SLUG_PATTERN.test(post.slug) && options.slugAvailable !== false) },
    { id: "excerpt", level: yes(post.excerpt.trim().length >= 50, "warn") },
  ];
  const points = checks.reduce((sum, check) => sum + (check.level === "good" ? 1 : check.level === "warn" ? 0.5 : 0), 0);
  return { score: Math.round((points / checks.length) * 100), checks, words, internalLinks: internal };
}
