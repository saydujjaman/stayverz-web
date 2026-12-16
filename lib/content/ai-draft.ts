/*
 * File: lib/content/ai-draft.ts — turns an AI blog draft into an editor document (web Sprint 14).
 *
 * Why: the blog writer (POST /v1/admin/assist/blog-draft) answers in simple blocks; the blog editor works with rich
 * documents (lib/content/schema.ts). This maps one to the other using only node types the editor already knows,
 * so staff can change everything afterwards:
 *   heading → heading (2, 3) · paragraph → paragraph (**bold** becomes bold) · list → bullet / numbered list
 *   table → table with a header row · callout → callout (tip, info, warning)
 *   diagram → figure (the SVG the server drew, with its caption)
 *   image_placeholder → a "warning" callout: "Image placeholder N: <what photo to add>" and "Alt text: …".
 *     Staff replace it with a picture (Insert → Image) and delete the callout, or just delete it.
 * No endpoints here.
 */
import { CONTENT_SCHEMA_VERSION } from "./schema";
import type { ContentDocument, RichNode } from "@/types/cms";
import type { DraftBlock } from "@/services/stayverz/assist";

/** Plain text with **bold** parts → text nodes (bold marked). */
function inline(text: string): RichNode[] {
  const nodes: RichNode[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
    if (!part) return;
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    nodes.push(bold ? { type: "text", text: bold[1], marks: [{ type: "bold" }] } : { type: "text", text: part });
  });
  return nodes;
}

const paragraph = (text: string): RichNode => (text ? { type: "paragraph", content: inline(text) } : { type: "paragraph" });

/** The draft's blocks as an editor document; `labels` are the placeholder words in the post's language. */
export function draftToDocument(blocks: DraftBlock[], labels: { image: string; alt: string }): ContentDocument {
  const content: RichNode[] = [];
  for (const b of blocks) {
    switch (b.type) {
      case "heading":
        content.push({ type: "heading", attrs: { level: b.level }, content: inline(b.text) });
        break;
      case "paragraph":
        content.push(paragraph(b.text));
        break;
      case "list":
        content.push({ type: b.ordered ? "orderedList" : "bulletList", content: b.items.map((item) => ({ type: "listItem", content: [paragraph(item)] })) });
        break;
      case "table":
        content.push({
          type: "table",
          content: [
            { type: "tableRow", content: b.header.map((h) => ({ type: "tableHeader", content: [paragraph(h)] })) },
            ...b.rows.map((row) => ({ type: "tableRow", content: row.map((c) => ({ type: "tableCell", content: [paragraph(c)] })) })),
          ],
        });
        break;
      case "callout":
        content.push({ type: "callout", attrs: { tone: b.tone }, content: [paragraph(b.text)] });
        break;
      case "image_placeholder":
        // stands out as a to-do in the editor; deleting the callout removes the placeholder
        content.push({
          type: "callout",
          attrs: { tone: "warning" },
          content: [
            { type: "paragraph", content: [{ type: "text", text: `${labels.image} ${b.n}: `, marks: [{ type: "bold" }] }, { type: "text", text: b.description }] },
            { type: "paragraph", content: [{ type: "text", text: `${labels.alt}: `, marks: [{ type: "italic" }] }, { type: "text", text: b.alt }] },
          ],
        });
        break;
      case "diagram":
        if (b.url) content.push({ type: "figure", attrs: { src: b.url, alt: b.alt.slice(0, 250), caption: b.caption, width: 100, align: "center" } });
        break;
    }
  }
  return { schemaVersion: CONTENT_SCHEMA_VERSION, doc: { type: "doc", content: content.length ? content : [{ type: "paragraph" }] } };
}
