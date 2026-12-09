import { Extension, mergeAttributes, Node, type AnyExtension, type Editor } from "@tiptap/core";
import { Blockquote } from "@tiptap/extension-blockquote";
import { FileHandler } from "@tiptap/extension-file-handler";
import { Highlight } from "@tiptap/extension-highlight";
import { ListItem } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { Youtube } from "@tiptap/extension-youtube";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { TextSelection } from "@tiptap/pm/state";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { isSafeLink } from "@/lib/content/schema";
import { FigureView, GalleryView, MediaTextView, TocView } from "./node-views";
import { SlashCommand } from "./slash-command";

/*
 * The editor's schema: exactly the nodes and marks of content schema v1
 * (lib/content/schema.ts). Content rules are narrowed to match the
 * validator, so the editor cannot produce a document the API would refuse.
 */

export type EditorPreset = "article" | "page";

const TEXT_BLOCKS = "(paragraph|heading|bulletList|orderedList)+";

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: TEXT_BLOCKS,
  defining: true,
  draggable: true,
  addAttributes() {
    return { tone: { default: "info", parseHTML: (element) => element.getAttribute("data-tone") ?? "info", renderHTML: (attrs) => ({ "data-tone": String(attrs.tone) }) } };
  },
  parseHTML() {
    return [{ tag: "aside[data-type=callout]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-type": "callout", class: "editor-callout" }), 0];
  },
});

const imageAttributes = {
  mediaId: { default: null },
  src: { default: "" },
  alt: { default: "" },
};

export const Figure = Node.create({
  name: "figure",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return { ...imageAttributes, caption: { default: "" }, width: { default: 100 }, align: { default: "center" } };
  },
  parseHTML() {
    return [{ tag: "figure[data-type=figure]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["figure", mergeAttributes(HTMLAttributes, { "data-type": "figure" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(FigureView);
  },
});

export const Gallery = Node.create({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return { layout: { default: "grid3" }, images: { default: [], rendered: false }, caption: { default: "" } };
  },
  parseHTML() {
    return [{ tag: "div[data-type=gallery]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "gallery" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(GalleryView);
  },
});

export const MediaText = Node.create({
  name: "mediaText",
  group: "block",
  content: TEXT_BLOCKS,
  draggable: true,
  isolating: true,
  addAttributes() {
    return { ...imageAttributes, imageSide: { default: "left" } };
  },
  parseHTML() {
    return [{ tag: "section[data-type=media-text]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["section", mergeAttributes(HTMLAttributes, { "data-type": "media-text" }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MediaTextView);
  },
});

export const TableOfContents = Node.create({
  name: "tableOfContents",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  parseHTML() {
    return [{ tag: "nav[data-type=toc]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["nav", mergeAttributes(HTMLAttributes, { "data-type": "toc" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },
});

/** Moves the top-level block around the cursor: Alt+↑ / Alt+↓ (keyboard alternative to dragging). */
function moveBlock(editor: Editor, direction: -1 | 1): boolean {
  const { state, view } = editor;
  const { $from } = state.selection;
  if ($from.depth < 1) return false;
  const index = $from.index(0);
  const target = index + direction;
  if (target < 0 || target >= state.doc.childCount) return false;
  const start = $from.before(1);
  const node = state.doc.child(index);
  const other = state.doc.child(target);
  const offset = state.selection.from - start;
  const tr = state.tr;
  if (direction === -1) {
    const otherStart = start - other.nodeSize;
    tr.delete(start, start + node.nodeSize).insert(otherStart, node);
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(otherStart + offset, tr.doc.content.size))));
  } else {
    const end = start + node.nodeSize;
    tr.delete(start, end).insert(start + other.nodeSize, node);
    const next = start + other.nodeSize + offset;
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(next, tr.doc.content.size))));
  }
  view.dispatch(tr.scrollIntoView());
  return true;
}

const BlockMove = Extension.create({
  name: "blockMove",
  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": () => moveBlock(this.editor, -1),
      "Alt-ArrowDown": () => moveBlock(this.editor, 1),
    };
  },
});

interface BuildOptions {
  preset: EditorPreset;
  placeholder: string;
  onFiles: (editor: Editor, files: File[], position: number | null) => void;
  slashLabels: (id: string) => string;
}

export function buildExtensions({ preset, placeholder, onFiles, slashLabels }: BuildOptions): AnyExtension[] {
  const article = preset === "article";
  const extensions: AnyExtension[] = [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      listItem: false,
      blockquote: false,
      codeBlock: { languageClassPrefix: "language-", HTMLAttributes: { class: "editor-code" } },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["mailto", "tel"],
        isAllowedUri: (url) => isSafeLink(url),
        HTMLAttributes: { rel: "noopener noreferrer", target: null },
      },
      dropcursor: { color: "#cc4a17", width: 2 },
    }),
    ListItem.extend({ content: "paragraph (paragraph|bulletList|orderedList|codeBlock|blockquote)*" }),
    Blockquote.extend({ content: TEXT_BLOCKS }),
    TextStyle,
    Color,
    FontSize,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
    Table.configure({ resizable: true, HTMLAttributes: { class: "editor-table" } }),
    TableRow,
    TableHeader.extend({ content: "(paragraph|bulletList|orderedList)+" }),
    TableCell.extend({ content: "(paragraph|bulletList|orderedList)+" }),
    Callout,
    Figure,
    Placeholder.configure({ placeholder, includeChildren: false }),
    CharacterCount,
    BlockMove,
    FileHandler.configure({
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
      onDrop: (editor, files, position) => onFiles(editor, files, position),
      onPaste: (editor, files) => onFiles(editor, files, null),
    }),
    SlashCommand.configure({ preset, label: slashLabels }),
  ];
  if (article) {
    extensions.push(Gallery, MediaText, TableOfContents, Youtube.configure({ nocookie: true, controls: true, modestBranding: true, addPasteHandler: true, HTMLAttributes: { class: "editor-youtube" } }));
  }
  return extensions;
}
