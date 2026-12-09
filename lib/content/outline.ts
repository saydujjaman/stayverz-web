import { headingId, parseArticle, type Block, type Inline } from "@/lib/blog/markdown";
import type { ContentDocument, GalleryItem, JsonValue, RichMark, RichNode } from "@/types/cms";
import { CONTENT_SCHEMA_VERSION } from "./schema";

/*
 * Reading a document without rendering it: heading anchors (shared by the
 * table of contents and the renderer), plain text, and the legacy Block view
 * the SEO checklist works on. Also the one-way migration from the old
 * Markdown article format to schema v1.
 */

export function nodeText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return " ";
  return (node.content ?? []).map(nodeText).join(node.type === "doc" || node.type === "listItem" ? " " : "");
}

export interface OutlineHeading {
  level: number;
  text: string;
  id: string;
}

/** Headings in order, with unique anchors. The renderer uses the same ids. */
export function headingsOf(document: ContentDocument): OutlineHeading[] {
  const seen = new Map<string, number>();
  const out: OutlineHeading[] = [];
  const walk = (node: RichNode) => {
    if (node.type === "heading") {
      const text = nodeText(node).trim();
      const base = headingId(text);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const level = typeof node.attrs?.level === "number" ? node.attrs.level : 2;
      out.push({ level, text, id: count ? `${base}-${count + 1}` : base });
      return;
    }
    for (const child of node.content ?? []) walk(child);
  };
  walk(document.doc);
  return out;
}

export function documentText(document: ContentDocument): string {
  return nodeText(document.doc).replace(/\s+/g, " ").trim();
}

export function documentWordCount(document: ContentDocument): number {
  return documentText(document).split(" ").filter(Boolean).length;
}

function attr(node: RichNode, name: string): string {
  const value = node.attrs?.[name];
  return typeof value === "string" ? value : "";
}

function galleryOf(node: RichNode): GalleryItem[] {
  const images = node.attrs?.images;
  if (!Array.isArray(images)) return [];
  return images.flatMap((item: JsonValue) => (item && typeof item === "object" && !Array.isArray(item) && typeof item.src === "string" ? [{ mediaId: null, src: item.src, alt: typeof item.alt === "string" ? item.alt : "", caption: "" }] : []));
}

function inlineOf(nodes: RichNode[] | undefined): Inline[] {
  const out: Inline[] = [];
  for (const node of nodes ?? []) {
    if (node.type !== "text") continue;
    const text: Inline = { kind: "text", text: node.text ?? "" };
    const link = node.marks?.find((mark: RichMark) => mark.type === "link");
    const href = link?.attrs?.href;
    out.push(typeof href === "string" ? { kind: "link", href, children: [text] } : text);
  }
  return out;
}

/** A lossy Block view of a document, for the SEO checklist (word count, headings, images, links). */
export function documentToBlocks(document: ContentDocument): Block[] {
  const headings = headingsOf(document);
  let headingIndex = 0;
  const blocks: Block[] = [];
  const walk = (node: RichNode) => {
    switch (node.type) {
      case "heading": {
        const heading = headings[headingIndex++];
        blocks.push({ kind: "heading", level: (heading?.level ?? 2) <= 2 ? 2 : 3, text: heading?.text ?? "", id: heading?.id ?? "section" });
        return;
      }
      case "paragraph":
        blocks.push({ kind: "paragraph", content: inlineOf(node.content) });
        return;
      case "figure":
      case "mediaText":
        blocks.push({ kind: "image", src: attr(node, "src"), alt: attr(node, "alt") });
        break;
      case "gallery":
        for (const item of galleryOf(node)) blocks.push({ kind: "image", src: item.src, alt: item.alt });
        return;
      case "codeBlock":
        return;
    }
    for (const child of node.content ?? []) walk(child);
  };
  walk(document.doc);
  return blocks;
}

function inlineToNodes(content: Inline[], marks: RichMark[] = []): RichNode[] {
  return content.flatMap((item): RichNode[] => {
    switch (item.kind) {
      case "text":
        return item.text ? [{ type: "text", text: item.text, ...(marks.length ? { marks } : {}) }] : [];
      case "code":
        return [{ type: "text", text: item.text, marks: [...marks, { type: "code" }] }];
      case "bold":
        return inlineToNodes(item.children, [...marks, { type: "bold" }]);
      case "italic":
        return inlineToNodes(item.children, [...marks, { type: "italic" }]);
      case "link":
        return inlineToNodes(item.children, [...marks, { type: "link", attrs: { href: item.href } }]);
    }
  });
}

function paragraph(content: Inline[]): RichNode {
  const nodes = inlineToNodes(content);
  return nodes.length ? { type: "paragraph", content: nodes } : { type: "paragraph" };
}

/** Migration: a legacy Markdown article becomes a schema v1 document with the same content. */
export function markdownToDocument(markdown: string): ContentDocument {
  const content: RichNode[] = parseArticle(markdown).map((block): RichNode => {
    switch (block.kind) {
      case "heading":
        return { type: "heading", attrs: { level: block.level }, content: [{ type: "text", text: block.text }] };
      case "paragraph":
        return paragraph(block.content);
      case "quote":
        return { type: "blockquote", content: [paragraph(block.content)] };
      case "list":
        return { type: block.ordered ? "orderedList" : "bulletList", content: block.items.map((item) => ({ type: "listItem", content: [paragraph(item)] })) };
      case "image":
        return { type: "figure", attrs: { src: block.src, alt: block.alt, caption: "", width: 100, align: "center" } };
    }
  });
  return { schemaVersion: CONTENT_SCHEMA_VERSION, doc: { type: "doc", content: content.length ? content : [{ type: "paragraph" }] } };
}

/** Plain paragraphs to a document (seed text for new pages). */
export function textToDocument(paragraphs: string[]): ContentDocument {
  return markdownToDocument(paragraphs.join("\n\n"));
}

