"use client";

import type { Editor, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Baseline,
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Underline,
  Undo2,
  Unlink,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { youtubeId } from "@/lib/content/embeds";
import { CALLOUT_TONES, CODE_LANGUAGES, CONTENT_SCHEMA_VERSION, FONT_SIZES, isSafeLink } from "@/lib/content/schema";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { ContentDocument, ContentMedia, JsonValue, RichMark, RichNode } from "@/types/cms";
import { BlockHandle } from "./block-handle";
import { blocksFor, runBlock, setDialogHandler, type BlockId, type DialogRequest } from "./commands";
import { EditorMediaContext, type EditorMedia } from "./context";
import { EditorSkeleton } from "./editor-skeleton";
import { buildExtensions, type EditorPreset } from "./extensions";
import { BlockIcon } from "./icons";
import { MediaDialog } from "./media-dialog";
import { measureImage, uploadMedia } from "./upload";
import "./editor.css";

/*
 * The one rich-text editor of the console (Blog and Website Content). The
 * `preset` decides the blocks: "article" adds galleries, image + text,
 * YouTube and the table of contents; "page" keeps legal and static pages to
 * text, tables and images. Its output is content schema v1 JSON.
 */

export interface EditorLinkTarget {
  title: string;
  path: string;
}

export interface RichEditorProps {
  value: ContentDocument;
  onChange: (value: ContentDocument) => void;
  preset: EditorPreset;
  label: string;
  placeholder?: string;
  editable?: boolean;
  linkTargets?: EditorLinkTarget[];
  /** Text direction and spell-check language of the content. */
  lang?: "en" | "bn";
}

const TEXT_COLORS = ["#171717", "#525252", "#cc4a17", "#0e7c79", "#1d4ed8", "#15803d", "#b45309", "#b91c1c"] as const;
const HIGHLIGHTS = ["#fef08a", "#fde2d4", "#ccfbf1", "#dbeafe", "#dcfce7", "#fce7f3"] as const;

function json(value: unknown): JsonValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (Array.isArray(value)) return value.map(json).filter((item): item is JsonValue => item !== undefined);
  if (typeof value === "object" && value !== null) {
    const out: Record<string, JsonValue> = {};
    for (const [key, item] of Object.entries(value)) {
      const converted = json(item);
      if (converted !== undefined) out[key] = converted;
    }
    return out;
  }
  return undefined;
}

function attrsOf(value: Record<string, unknown> | undefined): Record<string, JsonValue> | undefined {
  if (!value) return undefined;
  const converted = json(value);
  return converted && typeof converted === "object" && !Array.isArray(converted) ? converted : undefined;
}

/** Tiptap JSON → schema v1 node (JSON-safe values only). */
function toRich(node: JSONContent): RichNode {
  const out: RichNode = { type: node.type ?? "paragraph" };
  const attrs = attrsOf(node.attrs);
  if (attrs) out.attrs = attrs;
  if (typeof node.text === "string") out.text = node.text;
  if (node.marks?.length) out.marks = node.marks.map((mark): RichMark => ({ type: mark.type, ...(attrsOf(mark.attrs) ? { attrs: attrsOf(mark.attrs) } : {}) }));
  if (node.content?.length) out.content = node.content.map(toRich);
  return out;
}

export function documentOf(editor: Editor): ContentDocument {
  return { schemaVersion: CONTENT_SCHEMA_VERSION, doc: toRich(editor.getJSON()) };
}

function ToolButton({ label, icon: Icon, active = false, disabled = false, onClick, shortcut }: { label: string; icon: LucideIcon; active?: boolean; disabled?: boolean; onClick: () => void; shortcut?: string }) {
  const title = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={title}
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-sm transition-colors disabled:opacity-35", active ? "bg-primary-tint text-primary-strong" : "text-ink-secondary hover:bg-surface hover:text-ink")}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

function Popover({ label, icon, children, active = false }: { label: string; icon: ReactNode; children: (close: () => void) => ReactNode; active?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={label} title={label} className={cn("flex h-8 shrink-0 items-center justify-center gap-1 rounded-sm px-1.5", active || open ? "bg-primary-tint text-primary-strong" : "text-ink-secondary hover:bg-surface hover:text-ink")}>
        {icon}
      </button>
      {open ? <div className="absolute left-0 top-9 z-30 min-w-44 rounded-tile border border-border bg-surface p-2 shadow-card">{children(() => setOpen(false))}</div> : null}
    </div>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;

const selectClass = "h-8 rounded-sm border border-border bg-surface px-2 text-caption text-ink outline-none focus:border-primary";

function Toolbar({ editor, preset, onLink }: { editor: Editor; preset: EditorPreset; onLink: () => void }) {
  const t = useT();
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading") ? `h${String(e.getAttributes("heading").level)}` : e.isActive("codeBlock") ? "codeBlock" : "paragraph",
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      color: String(e.getAttributes("textStyle").color ?? ""),
      fontSize: String(e.getAttributes("textStyle").fontSize ?? ""),
      highlight: e.isActive("highlight"),
      align: ["left", "center", "right", "justify"].find((value) => e.isActive({ textAlign: value })) ?? "left",
      table: e.isActive("table"),
      callout: e.isActive("callout") ? String(e.getAttributes("callout").tone ?? "info") : null,
      language: e.isActive("codeBlock") ? String(e.getAttributes("codeBlock").language ?? "") : null,
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const alignments: { value: "left" | "center" | "right" | "justify"; icon: LucideIcon }[] = [
    { value: "left", icon: TextAlignStart },
    { value: "center", icon: TextAlignCenter },
    { value: "right", icon: TextAlignEnd },
    { value: "justify", icon: TextAlignJustify },
  ];
  const insertable = blocksFor(preset).filter((block) => !["paragraph", "h1", "h2", "h3", "h4", "h5", "h6"].includes(block.id));

  return (
    <div className="sticky top-0 z-20 border-b border-border bg-surface-subtle/95 backdrop-blur" role="toolbar" aria-label={t("editor.toolbar")}>
      <div className="flex items-center gap-0.5 overflow-x-auto px-2 py-1.5 [scrollbar-width:thin]">
        <ToolButton label={t("editor.undo")} shortcut="Ctrl+Z" icon={Undo2} disabled={!state.undo} onClick={() => chain().undo().run()} />
        <ToolButton label={t("editor.redo")} shortcut="Ctrl+Shift+Z" icon={Redo2} disabled={!state.redo} onClick={() => chain().redo().run()} />
        <Divider />
        <label className="sr-only" htmlFor="editor-block-type">{t("editor.blockType")}</label>
        <select id="editor-block-type" value={state.block} onChange={(event) => runBlock(editor, event.target.value as BlockId)} className={cn(selectClass, "w-32 shrink-0")}>
          {(["paragraph", "h1", "h2", "h3", "h4", "h5", "h6"] as const).map((id) => <option key={id} value={id}>{t(`editor.block.${id}`)}</option>)}
          {state.block === "codeBlock" ? <option value="codeBlock">{t("editor.block.codeBlock")}</option> : null}
        </select>
        <label className="sr-only" htmlFor="editor-font-size">{t("editor.fontSize")}</label>
        <select id="editor-font-size" value={state.fontSize} onChange={(event) => (event.target.value ? chain().setFontSize(event.target.value).run() : chain().unsetFontSize().run())} className={cn(selectClass, "w-[84px] shrink-0")} title={t("editor.fontSize")}>
          <option value="">{t("editor.defaultSize")}</option>
          {FONT_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        <Divider />
        <ToolButton label={t("editor.bold")} shortcut="Ctrl+B" icon={Bold} active={state.bold} onClick={() => chain().toggleBold().run()} />
        <ToolButton label={t("editor.italic")} shortcut="Ctrl+I" icon={Italic} active={state.italic} onClick={() => chain().toggleItalic().run()} />
        <ToolButton label={t("editor.underline")} shortcut="Ctrl+U" icon={Underline} active={state.underline} onClick={() => chain().toggleUnderline().run()} />
        <ToolButton label={t("editor.strike")} shortcut="Ctrl+Shift+S" icon={Strikethrough} active={state.strike} onClick={() => chain().toggleStrike().run()} />
        <ToolButton label={t("editor.code")} shortcut="Ctrl+E" icon={Code} active={state.code} onClick={() => chain().toggleCode().run()} />
        <Popover label={t("editor.textColor")} active={Boolean(state.color)} icon={<Baseline className="size-4" aria-hidden="true" style={state.color ? { color: state.color } : undefined} />}>
          {(close) => (
            <div className="grid grid-cols-4 gap-1.5">
              {TEXT_COLORS.map((color) => <button key={color} type="button" onClick={() => { chain().setColor(color).run(); close(); }} className={cn("size-7 rounded-sm border border-border", state.color === color && "ring-2 ring-primary")} style={{ backgroundColor: color }} aria-label={color} title={color} />)}
              <button type="button" onClick={() => { chain().unsetColor().run(); close(); }} className="col-span-4 mt-1 h-7 rounded-sm border border-border text-caption text-ink-secondary hover:bg-surface-subtle">{t("editor.resetColor")}</button>
            </div>
          )}
        </Popover>
        <Popover label={t("editor.highlight")} active={state.highlight} icon={<Highlighter className="size-4" aria-hidden="true" />}>
          {(close) => (
            <div className="grid grid-cols-3 gap-1.5">
              {HIGHLIGHTS.map((color) => <button key={color} type="button" onClick={() => { chain().setHighlight({ color }).run(); close(); }} className="size-7 rounded-sm border border-border" style={{ backgroundColor: color }} aria-label={color} title={color} />)}
              <button type="button" onClick={() => { chain().unsetHighlight().run(); close(); }} className="col-span-3 mt-1 h-7 rounded-sm border border-border text-caption text-ink-secondary hover:bg-surface-subtle">{t("editor.removeHighlight")}</button>
            </div>
          )}
        </Popover>
        <ToolButton label={t("editor.link")} shortcut="Ctrl+K" icon={Link2} active={state.link} onClick={onLink} />
        <ToolButton label={t("editor.clearFormatting")} icon={RemoveFormatting} onClick={() => chain().unsetAllMarks().clearNodes().run()} />
        <Divider />
        {alignments.map((item) => <ToolButton key={item.value} label={t(`editor.align.${item.value}`)} icon={item.icon} active={state.align === item.value} onClick={() => chain().setTextAlign(item.value).run()} />)}
        <Divider />
        {insertable.map((block) => (
          <button key={block.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runBlock(editor, block.id)} aria-label={t(`editor.block.${block.id}`)} title={t(`editor.block.${block.id}`)} className={cn("flex size-8 shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-surface hover:text-ink", ((block.id === "bulletList" && editor.isActive("bulletList")) || (block.id === "orderedList" && editor.isActive("orderedList")) || (block.id === "blockquote" && editor.isActive("blockquote"))) && "bg-primary-tint text-primary-strong")}>
            <BlockIcon id={block.id} />
          </button>
        ))}
      </div>
      {state.table || state.callout || state.language !== null ? (
        <div className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-1.5 text-caption">
          {state.table ? (
            <>
              <span className="mr-1 font-semibold text-ink-subtle">{t("editor.table.title")}</span>
              {(
                [
                  ["addRowBefore", () => chain().addRowBefore().run()],
                  ["addRowAfter", () => chain().addRowAfter().run()],
                  ["addColumnBefore", () => chain().addColumnBefore().run()],
                  ["addColumnAfter", () => chain().addColumnAfter().run()],
                  ["deleteRow", () => chain().deleteRow().run()],
                  ["deleteColumn", () => chain().deleteColumn().run()],
                  ["toggleHeaderRow", () => chain().toggleHeaderRow().run()],
                  ["mergeOrSplit", () => chain().mergeOrSplit().run()],
                  ["deleteTable", () => chain().deleteTable().run()],
                ] as const
              ).map(([key, run]) => (
                <button key={key} type="button" onMouseDown={(event) => event.preventDefault()} onClick={run} className={cn("h-7 rounded-sm border border-border bg-surface px-2 hover:bg-surface-subtle", key === "deleteTable" && "text-danger")}>{t(`editor.table.${key}`)}</button>
              ))}
            </>
          ) : null}
          {state.callout ? (
            <label className="flex items-center gap-1.5">
              <span className="font-semibold text-ink-subtle">{t("editor.callout.tone")}</span>
              <select value={state.callout} onChange={(event) => chain().updateAttributes("callout", { tone: event.target.value }).run()} className={selectClass}>
                {CALLOUT_TONES.map((tone) => <option key={tone} value={tone}>{t(`editor.callout.${tone}`)}</option>)}
              </select>
            </label>
          ) : null}
          {state.language !== null ? (
            <label className="flex items-center gap-1.5">
              <span className="font-semibold text-ink-subtle">{t("editor.codeLanguage")}</span>
              <select value={state.language} onChange={(event) => chain().updateAttributes("codeBlock", { language: event.target.value || null }).run()} className={selectClass}>
                <option value="">{t("editor.plainText")}</option>
                {CODE_LANGUAGES.filter((language) => language !== "plaintext").map((language) => <option key={language} value={language}>{language}</option>)}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SelectionMenu({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  const t = useT();
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), code: e.isActive("code"), link: e.isActive("link"), highlight: e.isActive("highlight") }),
  });
  const chain = () => editor.chain().focus();
  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8 }}
      shouldShow={({ editor: e, from, to }) => from !== to && e.isEditable && !e.isActive("figure") && !e.isActive("gallery") && !e.isActive("tableOfContents") && !e.isActive("youtube")}
      className="flex items-center gap-0.5 rounded-tile border border-border bg-surface p-1 shadow-card"
    >
      <ToolButton label={t("editor.bold")} icon={Bold} active={state.bold} onClick={() => chain().toggleBold().run()} />
      <ToolButton label={t("editor.italic")} icon={Italic} active={state.italic} onClick={() => chain().toggleItalic().run()} />
      <ToolButton label={t("editor.underline")} icon={Underline} active={state.underline} onClick={() => chain().toggleUnderline().run()} />
      <ToolButton label={t("editor.strike")} icon={Strikethrough} active={state.strike} onClick={() => chain().toggleStrike().run()} />
      <ToolButton label={t("editor.code")} icon={Code} active={state.code} onClick={() => chain().toggleCode().run()} />
      <ToolButton label={t("editor.highlight")} icon={Highlighter} active={state.highlight} onClick={() => chain().toggleHighlight({ color: HIGHLIGHTS[0] }).run()} />
      <ToolButton label={t("editor.link")} icon={Link2} active={state.link} onClick={onLink} />
      {state.link ? <ToolButton label={t("editor.unlink")} icon={Unlink} onClick={() => chain().extendMarkRange("link").unsetLink().run()} /> : null}
    </BubbleMenu>
  );
}

function LinkDialog({ editor, open, onClose, targets }: { editor: Editor; open: boolean; onClose: () => void; targets: EditorLinkTarget[] }) {
  const t = useT();
  // Mounted only while open, so it starts from the link under the cursor.
  const [href, setHref] = useState(() => {
    const value: unknown = editor.getAttributes("link").href;
    return typeof value === "string" ? value : "";
  });
  const [newTab, setNewTab] = useState(() => editor.getAttributes("link").target === "_blank");
  const [error, setError] = useState<string | null>(null);
  const apply = () => {
    const value = href.trim();
    if (!value) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onClose();
      return;
    }
    if (!isSafeLink(value)) {
      setError(t("editor.linkInvalid"));
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) chain.insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href: value, target: newTab ? "_blank" : null } }] }).run();
    else chain.setLink({ href: value, target: newTab ? "_blank" : null }).run();
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={t("editor.linkTitle")} footer={<><Button variant="ghost" onClick={onClose}>{t("admin.actions.cancel")}</Button><Button onClick={apply}>{t("editor.applyLink")}</Button></>}>
      <div className="grid gap-3">
        <Input label={t("editor.linkUrl")} value={href} onChange={(event) => setHref(event.target.value)} placeholder="https:// or /blog/…" error={error ?? undefined} autoFocus onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), apply())} />
        {targets.length ? (
          <label className="grid gap-1 text-small font-medium text-ink">
            {t("editor.internalLink")}
            <select value="" onChange={(event) => event.target.value && setHref(event.target.value)} className="h-10 rounded-control border border-border px-3 text-small">
              <option value="">{t("editor.chooseInternal")}</option>
              {targets.map((target) => <option key={target.path} value={target.path}>{target.title}</option>)}
            </select>
          </label>
        ) : null}
        <label className="flex items-center gap-2 text-small text-ink">
          <input type="checkbox" checked={newTab} onChange={(event) => setNewTab(event.target.checked)} className="size-4 accent-primary" />
          {t("editor.newTab")}
        </label>
      </div>
    </Dialog>
  );
}

function YoutubeDialog({ editor, open, onClose }: { editor: Editor; open: boolean; onClose: () => void }) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const insert = () => {
    if (!youtubeId(url)) {
      setError(t("editor.youtubeInvalid"));
      return;
    }
    editor.chain().focus().setYoutubeVideo({ src: url.trim() }).run();
    setUrl("");
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={t("editor.youtubeTitle")} description={t("editor.youtubeHelp")} footer={<><Button variant="ghost" onClick={onClose}>{t("admin.actions.cancel")}</Button><Button onClick={insert}>{t("editor.insert")}</Button></>}>
      <Input label={t("editor.youtubeUrl")} value={url} onChange={(event) => { setUrl(event.target.value); setError(null); }} placeholder="https://www.youtube.com/watch?v=…" error={error ?? undefined} autoFocus />
    </Dialog>
  );
}

export function RichEditor({ value, onChange, preset, label, placeholder, editable = true, linkTargets = [], lang = "en" }: RichEditorProps) {
  const t = useT();
  const wrapper = useRef<HTMLDivElement>(null);
  const changeRef = useRef(onChange);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [mediaRequest, setMediaRequest] = useState<{ multiple: boolean; resolve: (media: ContentMedia[]) => void } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  useEffect(() => {
    changeRef.current = onChange;
  }, [onChange]);

  const extensions = useMemo(
    () =>
      buildExtensions({
        preset,
        placeholder: placeholder ?? t("editor.placeholder"),
        slashLabels: (id) => (id === "noResults" ? t("editor.noResults") : t(`editor.block.${id}` as MessageKey)),
        onFiles: (current, files, position) => {
          for (const file of files.slice(0, 6)) {
            measureImage(file)
              .then((size) => uploadMedia(file, { alt: "", caption: "", ...size }, () => undefined))
              .then((media) => {
                const content = { type: "figure", attrs: { mediaId: media.id, src: media.url, alt: media.alt, caption: "", width: 100, align: "center" } };
                if (position !== null) current.chain().insertContentAt(position, content).run();
                else current.chain().focus().insertContent(content).run();
              })
              .catch(() => setUploadError(t("cms.media.failed")));
          }
        },
      }),
    [preset, placeholder, t],
  );

  const editor = useEditor({
    extensions,
    content: value.doc as JSONContent,
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: "editor-content", "aria-label": label, "aria-multiline": "true", role: "textbox", lang, spellcheck: "true" },
    },
    onUpdate: ({ editor: current }) => changeRef.current(documentOf(current)),
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  const media: EditorMedia = useMemo(
    () => ({
      pick: (options = {}) => new Promise<ContentMedia[]>((resolve) => setMediaRequest({ multiple: options.multiple ?? false, resolve })),
    }),
    [],
  );

  useEffect(() => {
    if (!editor) return;
    setDialogHandler(editor, (request) => {
      if (request !== "image" && request !== "gallery" && request !== "mediaText") {
        setDialog(request);
        return;
      }
      const kind = request;
      void media.pick({ multiple: kind === "gallery" }).then((picked) => {
        if (!picked.length) return;
        const first = picked[0]!;
        if (kind === "image") editor.chain().focus().insertContent({ type: "figure", attrs: { mediaId: first.id, src: first.url, alt: first.alt, caption: first.caption, width: 100, align: "center" } }).run();
        if (kind === "gallery") editor.chain().focus().insertContent({ type: "gallery", attrs: { layout: "grid3", caption: "", images: picked.map((item) => ({ mediaId: item.id, src: item.url, alt: item.alt, caption: item.caption })) } }).run();
        if (kind === "mediaText") editor.chain().focus().insertContent({ type: "mediaText", attrs: { mediaId: first.id, src: first.url, alt: first.alt, imageSide: "left" }, content: [{ type: "paragraph" }] }).run();
      });
    });
  }, [editor, media]);

  useEffect(() => {
    if (!editor) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && editor.isFocused) {
        event.preventDefault();
        setDialog("link");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editor]);

  if (!editor) return <EditorSkeleton />;

  const words = editor.storage.characterCount.words();

  return (
    <EditorMediaContext.Provider value={media}>
      <div className="overflow-hidden rounded-card border border-border/80 bg-surface shadow-card">
        {editable ? <Toolbar editor={editor} preset={preset} onLink={() => setDialog("link")} /> : null}
        <div ref={wrapper} className="relative px-4 py-5 sm:px-8 desktop:px-12">
          {editable ? <BlockHandle editor={editor} container={wrapper} /> : null}
          <EditorContent editor={editor} />
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-caption text-ink-subtle">
          <span>{t("editor.hint")}</span>
          <WordCount editor={editor} initial={words} />
        </div>
        {uploadError ? <p role="alert" className="border-t border-border px-4 py-2 text-caption text-danger">{uploadError}</p> : null}
      </div>
      {editable ? <SelectionMenu editor={editor} onLink={() => setDialog("link")} /> : null}
      {dialog === "link" ? <LinkDialog editor={editor} open onClose={() => setDialog(null)} targets={linkTargets} /> : null}
      <YoutubeDialog editor={editor} open={dialog === "youtube"} onClose={() => setDialog(null)} />
      <MediaDialog
        open={mediaRequest !== null}
        multiple={mediaRequest?.multiple ?? false}
        onClose={() => {
          mediaRequest?.resolve([]);
          setMediaRequest(null);
        }}
        onSelect={(picked) => {
          mediaRequest?.resolve(picked);
          setMediaRequest(null);
        }}
      />
    </EditorMediaContext.Provider>
  );
}

function WordCount({ editor, initial }: { editor: Editor; initial: number }) {
  const t = useT();
  const words = useEditorState({ editor, selector: ({ editor: e }) => (e.storage.characterCount ? e.storage.characterCount.words() : initial) });
  return <span className="tabular-nums">{t("editor.words", { count: words })}</span>;
}
