import type { Editor } from "@tiptap/core";
import type { EditorPreset } from "./extensions";

/*
 * Block insert commands shared by the toolbar and the slash menu. Blocks that
 * need input (images, galleries, video, links) ask the editor shell through
 * the request registry, which opens the right dialog.
 */

export type DialogRequest = "image" | "gallery" | "mediaText" | "youtube" | "link";

const requests = new WeakMap<Editor, (request: DialogRequest) => void>();

export function setDialogHandler(editor: Editor, handler: (request: DialogRequest) => void): void {
  requests.set(editor, handler);
}

export function requestDialog(editor: Editor, request: DialogRequest): void {
  requests.get(editor)?.(request);
}

export type BlockId =
  | "paragraph"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "bulletList"
  | "orderedList"
  | "blockquote"
  | "callout"
  | "codeBlock"
  | "divider"
  | "table"
  | "image"
  | "gallery"
  | "mediaText"
  | "youtube"
  | "toc";

export interface BlockDefinition {
  id: BlockId;
  /** Searchable words besides the label. */
  keywords: string;
  articleOnly?: boolean;
}

export const BLOCKS: readonly BlockDefinition[] = [
  { id: "paragraph", keywords: "text paragraph p" },
  { id: "h1", keywords: "heading title h1" },
  { id: "h2", keywords: "heading subtitle h2" },
  { id: "h3", keywords: "heading h3" },
  { id: "h4", keywords: "heading h4" },
  { id: "h5", keywords: "heading h5" },
  { id: "h6", keywords: "heading h6" },
  { id: "bulletList", keywords: "list bullet ul" },
  { id: "orderedList", keywords: "list numbered ol" },
  { id: "blockquote", keywords: "quote blockquote" },
  { id: "callout", keywords: "callout info note box highlight" },
  { id: "codeBlock", keywords: "code snippet pre" },
  { id: "divider", keywords: "divider line hr rule" },
  { id: "table", keywords: "table grid" },
  { id: "image", keywords: "image photo picture upload" },
  { id: "gallery", keywords: "gallery images photos grid", articleOnly: true },
  { id: "mediaText", keywords: "image text side columns", articleOnly: true },
  { id: "youtube", keywords: "youtube video embed", articleOnly: true },
  { id: "toc", keywords: "table of contents toc outline", articleOnly: true },
];

export function blocksFor(preset: EditorPreset): BlockDefinition[] {
  return BLOCKS.filter((block) => preset === "article" || !block.articleOnly);
}

export function runBlock(editor: Editor, id: BlockId): void {
  const chain = editor.chain().focus();
  switch (id) {
    case "paragraph":
      chain.setParagraph().run();
      return;
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      chain.setHeading({ level: Number(id.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6 }).run();
      return;
    case "bulletList":
      chain.toggleBulletList().run();
      return;
    case "orderedList":
      chain.toggleOrderedList().run();
      return;
    case "blockquote":
      chain.toggleBlockquote().run();
      return;
    case "callout":
      chain.insertContent({ type: "callout", attrs: { tone: "info" }, content: [{ type: "paragraph" }] }).run();
      return;
    case "codeBlock":
      chain.toggleCodeBlock().run();
      return;
    case "divider":
      chain.setHorizontalRule().run();
      return;
    case "table":
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      return;
    case "toc":
      chain.insertContent({ type: "tableOfContents" }).run();
      return;
    case "image":
    case "gallery":
    case "mediaText":
    case "youtube":
      requestDialog(editor, id);
      return;
  }
}
