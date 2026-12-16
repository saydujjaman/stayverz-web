import type { ContentDocument, GalleryItem, JsonValue, RichMark, RichNode } from "@/types/cms";
import { youtubeId } from "./embeds";

/*
 * Content schema v1: the only nodes, marks and attributes a stored document
 * may contain. The editor (components/editor) can produce exactly these, the
 * renderer (components/content/rich-content.tsx) renders exactly these, and
 * the backend must apply the same rules (docs/backend/admin_doc_2/CMS_CONTENT_SCHEMA.md).
 *
 * validateDocument never silently drops content: an unknown node or mark, an
 * unsafe URL or an embedded file is reported as a problem and the save is
 * refused. Unknown attributes are removed (they carry no content).
 */

export const CONTENT_SCHEMA_VERSION = 1;

export const CALLOUT_TONES = ["info", "tip", "warning", "success"] as const;
export const FIGURE_ALIGNS = ["left", "center", "right", "wide", "full"] as const;
export const GALLERY_LAYOUTS = ["grid2", "grid3", "mosaic"] as const;
export const TEXT_ALIGNS = ["left", "center", "right", "justify"] as const;
export const FONT_SIZES = ["14px", "16px", "18px", "20px", "24px", "30px", "36px"] as const;
export const CODE_LANGUAGES = ["plaintext", "javascript", "typescript", "json", "html", "css", "bash", "sql"] as const;

export const LIMITS = { nodes: 20_000, depth: 24, textLength: 200_000, galleryImages: 24, captionLength: 300, altLength: 200 } as const;

export type CalloutTone = (typeof CALLOUT_TONES)[number];
export type FigureAlign = (typeof FIGURE_ALIGNS)[number];
export type GalleryLayout = (typeof GALLERY_LAYOUTS)[number];

type AttrRule = (value: JsonValue | undefined) => { ok: true; value: JsonValue } | { ok: false };

interface NodeRule {
  attrs: Record<string, AttrRule>;
  /** Allowed child node types; empty = leaf (or text only via `text`). */
  children: readonly string[];
  /** Marks allowed on text inside this node. */
  marks: boolean;
}

const ok = (value: JsonValue) => ({ ok: true as const, value });
const bad = { ok: false as const };

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SAFE_LINK = /^(https?:\/\/[^\s]+|\/(?!\/)[^\s]*|#[\w-]*|mailto:[^\s]+|tel:\+?[0-9 -]+)$/i;
const SAFE_IMAGE = /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/i;
/** web Sprint 14: on a developer PC the API stores pictures locally and serves them over plain http from localhost. */
const DEV_IMAGE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s]*$/i;

export function isSafeLink(url: string): boolean {
  return SAFE_LINK.test(url.trim());
}

export function isSafeImageSrc(url: string): boolean {
  const value = url.trim();
  // https anywhere; http only from localhost, and never in production
  const allowed = SAFE_IMAGE.test(value) || (process.env.NODE_ENV !== "production" && DEV_IMAGE.test(value));
  return allowed && !/^\/\/|^data:|^javascript:/i.test(value);
}

function choice<const T extends string>(options: readonly T[], fallback: T | null): AttrRule {
  return (value) => (typeof value === "string" && options.some((option) => option === value) ? ok(value) : fallback === null ? ok(null) : ok(fallback));
}

function int(min: number, max: number, fallback: number | null): AttrRule {
  return (value) => (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? ok(value) : ok(fallback));
}

function text(max: number): AttrRule {
  return (value) => ok(typeof value === "string" ? value.slice(0, max) : "");
}

const optionalId: AttrRule = (value) => ok(typeof value === "string" && /^[\w.-]{1,80}$/.test(value) ? value : null);

const imageSrc: AttrRule = (value) => (typeof value === "string" && isSafeImageSrc(value) ? ok(value.trim()) : bad);

const colorAttr: AttrRule = (value) => ok(typeof value === "string" && HEX_COLOR.test(value) ? value.toLowerCase() : null);

const colwidth: AttrRule = (value) => ok(Array.isArray(value) && value.every((item) => typeof item === "number" && item > 0 && item < 2000) ? value : null);

const galleryImages: AttrRule = (value) => {
  if (!Array.isArray(value) || value.length > LIMITS.galleryImages) return bad;
  const items: GalleryItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return bad;
    const src = entry.src;
    if (typeof src !== "string" || !isSafeImageSrc(src)) return bad;
    items.push({
      mediaId: typeof entry.mediaId === "string" && /^[\w.-]{1,80}$/.test(entry.mediaId) ? entry.mediaId : null,
      src: src.trim(),
      alt: typeof entry.alt === "string" ? entry.alt.slice(0, LIMITS.altLength) : "",
      caption: typeof entry.caption === "string" ? entry.caption.slice(0, LIMITS.captionLength) : "",
    });
  }
  return ok(items.map((item) => ({ ...item })));
};

const youtubeSrc: AttrRule = (value) => (typeof value === "string" && youtubeId(value) ? ok(value.trim()) : bad);

const textAlign = choice(TEXT_ALIGNS, null);

const INLINE = ["text", "hardBreak"] as const;
const BLOCKS = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule", "table", "callout", "figure", "gallery", "mediaText", "youtube", "tableOfContents"] as const;
const SIMPLE_BLOCKS = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule", "table", "callout", "figure"] as const;
const TEXT_BLOCKS = ["paragraph", "heading", "bulletList", "orderedList"] as const;

export const NODE_RULES: Record<string, NodeRule> = {
  doc: { attrs: {}, children: BLOCKS, marks: false },
  paragraph: { attrs: { textAlign }, children: INLINE, marks: true },
  heading: { attrs: { level: int(1, 6, 2), textAlign }, children: INLINE, marks: true },
  text: { attrs: {}, children: [], marks: true },
  hardBreak: { attrs: {}, children: [], marks: false },
  bulletList: { attrs: {}, children: ["listItem"], marks: false },
  orderedList: { attrs: { start: int(1, 10_000, 1), type: choice(["1", "a", "A", "i", "I"], null) }, children: ["listItem"], marks: false },
  listItem: { attrs: {}, children: ["paragraph", "bulletList", "orderedList", "codeBlock", "blockquote"], marks: false },
  blockquote: { attrs: {}, children: ["paragraph", "heading", "bulletList", "orderedList"], marks: false },
  codeBlock: { attrs: { language: choice(CODE_LANGUAGES, null) }, children: ["text"], marks: false },
  horizontalRule: { attrs: {}, children: [], marks: false },
  table: { attrs: {}, children: ["tableRow"], marks: false },
  tableRow: { attrs: {}, children: ["tableHeader", "tableCell"], marks: false },
  tableHeader: { attrs: { colspan: int(1, 20, 1), rowspan: int(1, 50, 1), colwidth }, children: ["paragraph", "bulletList", "orderedList"], marks: false },
  tableCell: { attrs: { colspan: int(1, 20, 1), rowspan: int(1, 50, 1), colwidth }, children: ["paragraph", "bulletList", "orderedList"], marks: false },
  callout: { attrs: { tone: choice(CALLOUT_TONES, "info") }, children: TEXT_BLOCKS, marks: false },
  figure: {
    attrs: { mediaId: optionalId, src: imageSrc, alt: text(LIMITS.altLength), caption: text(LIMITS.captionLength), width: int(20, 100, 100), align: choice(FIGURE_ALIGNS, "center") },
    children: [],
    marks: false,
  },
  gallery: { attrs: { layout: choice(GALLERY_LAYOUTS, "grid3"), images: galleryImages, caption: text(LIMITS.captionLength) }, children: [], marks: false },
  mediaText: {
    attrs: { mediaId: optionalId, src: imageSrc, alt: text(LIMITS.altLength), imageSide: choice(["left", "right"], "left") },
    children: TEXT_BLOCKS,
    marks: false,
  },
  youtube: { attrs: { src: youtubeSrc, start: int(0, 86_400, 0), width: int(200, 1920, 640), height: int(120, 1080, 360) }, children: [], marks: false },
  tableOfContents: { attrs: {}, children: [], marks: false },
};

/** Nodes the "page" preset (legal and static pages) may use: no article layout blocks. */
export const PAGE_BLOCKS: readonly string[] = SIMPLE_BLOCKS;

type MarkRule = Record<string, AttrRule>;

const linkHref: AttrRule = (value) => (typeof value === "string" && isSafeLink(value) ? ok(value.trim()) : bad);

export const MARK_RULES: Record<string, MarkRule> = {
  bold: {},
  italic: {},
  underline: {},
  strike: {},
  code: {},
  link: { href: linkHref, target: choice(["_blank"], null) },
  textStyle: { color: colorAttr, fontSize: choice(FONT_SIZES, null) },
  highlight: { color: colorAttr },
};

export type DocumentProblem =
  | { code: "unsupported_node"; type: string }
  | { code: "unsupported_mark"; type: string }
  | { code: "misplaced_node"; type: string; parent: string }
  | { code: "invalid_attribute"; type: string; attribute: string }
  | { code: "too_large" }
  | { code: "not_a_document" }
  | { code: "schema_version" };

export type ValidatedDocument = { ok: true; value: ContentDocument } | { ok: false; problems: DocumentProblem[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  if (isRecord(value)) return Object.values(value).every(isJson);
  return false;
}

/**
 * Checks a document against schema v1 and returns a clean copy (known
 * attributes only, normalised values). `allowed` limits the block types, for
 * the simpler page preset.
 */
export function validateDocument(input: unknown, allowed: readonly string[] = BLOCKS): ValidatedDocument {
  const problems: DocumentProblem[] = [];
  if (!isRecord(input) || !isRecord(input.doc)) return { ok: false, problems: [{ code: "not_a_document" }] };
  const version = input.schemaVersion;
  if (version !== CONTENT_SCHEMA_VERSION) return { ok: false, problems: [{ code: "schema_version" }] };
  let count = 0;
  let textLength = 0;

  const cleanMarks = (marks: unknown, type: string): RichMark[] | undefined => {
    if (marks === undefined) return undefined;
    if (!Array.isArray(marks)) {
      problems.push({ code: "invalid_attribute", type, attribute: "marks" });
      return undefined;
    }
    const out: RichMark[] = [];
    for (const mark of marks) {
      if (!isRecord(mark) || typeof mark.type !== "string") continue;
      const rule = MARK_RULES[mark.type];
      if (!rule) {
        problems.push({ code: "unsupported_mark", type: mark.type });
        continue;
      }
      const attrs: Record<string, JsonValue> = {};
      const given = isRecord(mark.attrs) ? mark.attrs : {};
      for (const [name, check] of Object.entries(rule)) {
        const raw = given[name];
        const result = check(isJson(raw) ? raw : undefined);
        if (!result.ok) problems.push({ code: "invalid_attribute", type: mark.type, attribute: name });
        else if (result.value !== null) attrs[name] = result.value;
      }
      out.push(Object.keys(attrs).length ? { type: mark.type, attrs } : { type: mark.type });
    }
    return out.length ? out : undefined;
  };

  const walk = (node: unknown, parent: string, depth: number): RichNode | null => {
    count += 1;
    if (count > LIMITS.nodes || depth > LIMITS.depth) {
      if (!problems.some((problem) => problem.code === "too_large")) problems.push({ code: "too_large" });
      return null;
    }
    if (!isRecord(node) || typeof node.type !== "string") {
      problems.push({ code: "not_a_document" });
      return null;
    }
    const type = node.type;
    const rule = NODE_RULES[type];
    if (!rule) {
      problems.push({ code: "unsupported_node", type });
      return null;
    }
    const parentRule = NODE_RULES[parent];
    const allowedHere = parent === "doc" ? allowed : parentRule?.children ?? [];
    if (type !== "doc" && !allowedHere.includes(type)) {
      problems.push({ code: "misplaced_node", type, parent });
      return null;
    }
    if (type === "text") {
      const value = typeof node.text === "string" ? node.text : "";
      textLength += value.length;
      if (textLength > LIMITS.textLength && !problems.some((problem) => problem.code === "too_large")) problems.push({ code: "too_large" });
      const marks = NODE_RULES[parent]?.marks ? cleanMarks(node.marks, type) : undefined;
      return marks ? { type, text: value, marks } : { type, text: value };
    }
    const out: RichNode = { type };
    const given = isRecord(node.attrs) ? node.attrs : {};
    const attrs: Record<string, JsonValue> = {};
    for (const [name, check] of Object.entries(rule.attrs)) {
      const raw = given[name];
      const result = check(isJson(raw) ? raw : undefined);
      if (!result.ok) problems.push({ code: "invalid_attribute", type, attribute: name });
      else if (result.value !== null) attrs[name] = result.value;
    }
    if (Object.keys(attrs).length) out.attrs = attrs;
    if (Array.isArray(node.content) && rule.children.length) {
      const children = node.content.map((child) => walk(child, type, depth + 1)).filter((child): child is RichNode => child !== null);
      if (children.length) out.content = children;
    } else if (Array.isArray(node.content) && node.content.length && rule.children.length === 0) {
      problems.push({ code: "misplaced_node", type: "content", parent: type });
    }
    return out;
  };

  const doc = walk(input.doc, "doc", 0);
  if (!doc || doc.type !== "doc") problems.push({ code: "not_a_document" });
  if (problems.length || !doc) return { ok: false, problems };
  if (!doc.content?.length) doc.content = [{ type: "paragraph" }];
  return { ok: true, value: { schemaVersion: CONTENT_SCHEMA_VERSION, doc } };
}

export function emptyDocument(): ContentDocument {
  return { schemaVersion: CONTENT_SCHEMA_VERSION, doc: { type: "doc", content: [{ type: "paragraph" }] } };
}

/**
 * Upgrades a stored document to the current schema version. Each future
 * version adds one step here (and the backend runs the same migration in
 * bulk); old documents are never rendered with a newer schema unmigrated.
 */
export function migrateDocument(input: unknown): unknown {
  if (!isRecord(input)) return input;
  // Version 0: a bare Tiptap doc without the envelope (early drafts).
  if (input.type === "doc") return { schemaVersion: CONTENT_SCHEMA_VERSION, doc: input };
  return input;
}

/** Short, translatable description of the first problem (for error messages). */
export function describeProblem(problem: DocumentProblem): string {
  switch (problem.code) {
    case "unsupported_node":
      return `Unsupported block "${problem.type}".`;
    case "unsupported_mark":
      return `Unsupported formatting "${problem.type}".`;
    case "misplaced_node":
      return `"${problem.type}" is not allowed inside "${problem.parent}".`;
    case "invalid_attribute":
      return `Invalid ${problem.attribute} on "${problem.type}" (unsafe or unsupported value).`;
    case "too_large":
      return "The document is too large.";
    case "schema_version":
      return "The document uses an unknown schema version.";
    case "not_a_document":
      return "The content is not a valid document.";
  }
}
