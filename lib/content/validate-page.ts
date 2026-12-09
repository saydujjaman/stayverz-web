import { SLUG_PATTERN } from "@/lib/admin/format";
import { CONTENT_LOCALES, type ContentPageInput, type PageTranslation } from "@/types/cms";
import { migrateDocument, PAGE_BLOCKS, validateDocument } from "./schema";

/*
 * Website page input, checked on the server before it reaches the API (the
 * backend applies the same rules: CMS_API_SPECIFICATION.md). Field errors use
 * admin.validation.<key> messages.
 */

export type PageFieldError = "required" | "tooLong" | "slug" | "url" | "document";

export type ValidatedPage = { ok: true; value: ContentPageInput } | { ok: false; errors: Record<string, PageFieldError> };

const SAFE_OG = /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(source: Record<string, unknown>, field: string, max: number, errors: Record<string, PageFieldError>, path: string, required = false): string {
  const value = typeof source[field] === "string" ? source[field].trim() : "";
  if (required && !value) errors[path] = "required";
  else if (value.length > max) errors[path] = "tooLong";
  return value.slice(0, max);
}

export function validatePageInput(input: unknown): ValidatedPage {
  const errors: Record<string, PageFieldError> = {};
  const source = isRecord(input) ? input : {};
  const slug = typeof source.slug === "string" ? source.slug.trim() : "";
  if (!slug) errors.slug = "required";
  else if (slug.length > 90 || !SLUG_PATTERN.test(slug)) errors.slug = "slug";
  const given = isRecord(source.translations) ? source.translations : {};
  const translations: ContentPageInput["translations"] = {};
  for (const locale of CONTENT_LOCALES) {
    const raw = given[locale];
    if (!isRecord(raw)) continue;
    const seoSource = isRecord(raw.seo) ? raw.seo : {};
    const document = validateDocument(migrateDocument(raw.document), PAGE_BLOCKS);
    if (!document.ok) errors[`${locale}.document`] = "document";
    const ogImage = typeof seoSource.ogImage === "string" ? seoSource.ogImage.trim() : "";
    if (ogImage && !SAFE_OG.test(ogImage)) errors[`${locale}.seo.ogImage`] = "url";
    const translation: PageTranslation = {
      title: text(raw, "title", 140, errors, `${locale}.title`, true),
      summary: text(raw, "summary", 300, errors, `${locale}.summary`),
      document: document.ok ? document.value : { schemaVersion: 1, doc: { type: "doc" } },
      seo: {
        metaTitle: text(seoSource, "metaTitle", 120, errors, `${locale}.seo.metaTitle`),
        metaDescription: text(seoSource, "metaDescription", 320, errors, `${locale}.seo.metaDescription`),
        ogImage,
        robotsIndex: seoSource.robotsIndex !== false,
      },
    };
    translations[locale] = translation;
  }
  if (!translations.en && !translations.bn) errors.translations = "required";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { slug, translations } };
}
