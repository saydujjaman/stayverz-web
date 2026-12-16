import "server-only";

/*
 * File: services/stayverz/assist.ts — the AI icon on text fields and the blog writer, on the Stayverz API (web Sprint 14).
 *
 * Why: every text box in the admin console can have the AI rewrite its text (friendlier, more formal, shorter, into
 * another language) or write it from a short instruction; the blog editor can have a whole post drafted from its
 * title. This adapter turns the API's answers into plain, typed objects for the server actions
 * (features/admin/assist-actions.ts). No AI keys or model calls exist in the browser or in this app.
 *
 * API calls:
 *   GET  /v1/assist/config?portal=admin     whether the AI icon shows, the languages and tones
 *   POST /v1/assist/rewrite                 { text, language, tone, field, portal: admin }
 *   POST /v1/assist/write                   { instruction, current?, language, tone, field, length, portal: admin }
 *   POST /v1/admin/assist/blog-draft        { title, language, length, audience?, keywords?, notes? } [content.manage]
 */
import { apiRequest } from "@/lib/api/client";
import { bool, list, num, obj, str } from "./parse";

export const TONES = ["as_is", "friendly", "formal", "shorter"] as const;
export type Tone = (typeof TONES)[number];
export const LENGTHS = ["short", "medium", "long"] as const;
export type Length = (typeof LENGTHS)[number];
/** What kind of text a field holds; the AI writes differently for each (the API's list). */
export const AI_FIELDS = ["message", "listing", "review", "profile", "support", "blog", "help", "email", "notification", "promo", "setting", "other"] as const;
export type AiField = (typeof AI_FIELDS)[number];

export interface AssistConfig {
  /** the admin switch is on and an AI provider is set up */
  enabled: boolean;
  defaultLanguage: string;
  languages: { code: string; name: string; nativeName: string }[];
}

/** Whether the AI icon shows in the admin console, and the languages it writes in. */
export async function assistConfig(): Promise<AssistConfig> {
  const body = obj(await apiRequest("/v1/assist/config?portal=admin"));
  const rewrite = obj(body.rewrite);
  return {
    enabled: bool(rewrite.enabled),
    defaultLanguage: str(rewrite.defaultLanguage) || "en",
    languages: list(rewrite.languages).map((l) => {
      const o = obj(l);
      return { code: str(o.code), name: str(o.name), nativeName: str(o.nativeName) };
    }),
  };
}

/** The field's text rewritten (a preview). */
export async function rewriteText(input: { text: string; language: string; tone: Tone; field: AiField }): Promise<string> {
  const body = obj(await apiRequest("/v1/assist/rewrite", { method: "POST", body: { ...input, portal: "admin" } }));
  return str(body.text);
}

/** The field's text written from an instruction (a preview). */
export async function writeText(input: { instruction: string; current?: string; language: string; tone: Tone; field: AiField; length: Length }): Promise<string> {
  const body = obj(await apiRequest("/v1/assist/write", { method: "POST", body: { ...input, current: input.current || undefined, portal: "admin" } }));
  return str(body.text);
}

/** One block of a drafted post (the API's shape, checked). */
export type DraftBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "callout"; tone: "tip" | "info" | "warning"; text: string }
  | { type: "image_placeholder"; n: number; description: string; alt: string }
  | { type: "diagram"; n: number; alt: string; caption: string; url: string | null };

export interface BlogDraft {
  title: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  blocks: DraftBlock[];
  markdown: string;
}

/** A known block, or null for anything this console does not know (it is skipped). */
function block(value: unknown): DraftBlock | null {
  const b = obj(value);
  const strings = (v: unknown) => list(v).map((x) => str(x));
  switch (str(b.type)) {
    case "heading":
      return { type: "heading", level: num(b.level) === 3 ? 3 : 2, text: str(b.text) };
    case "paragraph":
      return { type: "paragraph", text: str(b.text) };
    case "list":
      return { type: "list", ordered: bool(b.ordered), items: strings(b.items) };
    case "table":
      return { type: "table", header: strings(b.header), rows: list(b.rows).map(strings) };
    case "callout": {
      const tone = str(b.tone);
      return { type: "callout", tone: tone === "warning" || tone === "info" ? tone : "tip", text: str(b.text) };
    }
    case "image_placeholder":
      return { type: "image_placeholder", n: num(b.n), description: str(b.description), alt: str(b.alt) };
    case "diagram":
      return { type: "diagram", n: num(b.n), alt: str(b.alt), caption: str(b.caption), url: str(b.url) || null };
    default:
      return null;
  }
}

/** A blog post drafted from its title (nothing is saved). */
export async function blogDraft(input: { title: string; language: "en" | "bn"; length: Length; audience?: string; keywords?: string[]; notes?: string }): Promise<BlogDraft> {
  const body = obj(await apiRequest("/v1/admin/assist/blog-draft", { method: "POST", body: input }));
  return {
    title: str(body.title),
    excerpt: str(body.excerpt),
    seoTitle: str(body.seoTitle),
    seoDescription: str(body.seoDescription),
    tags: list(body.tags).map((x) => str(x)),
    blocks: list(body.blocks).map(block).filter((b): b is DraftBlock => b !== null),
    markdown: str(body.markdown),
  };
}
