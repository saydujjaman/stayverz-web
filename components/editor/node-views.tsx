"use client";

import { NodeViewContent, NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { ArrowLeft, ArrowRight, ImagePlus, Replace, Trash2 } from "lucide-react";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { headingId } from "@/lib/blog/markdown";
import { FIGURE_ALIGNS, GALLERY_LAYOUTS } from "@/lib/content/schema";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { GalleryItem, JsonValue } from "@/types/cms";
import { useEditorMedia } from "./context";

/*
 * Interactive views for media blocks inside the editor. They only change node
 * attributes (media id, URL, alt, caption, size, alignment); the stored
 * document never holds image bytes.
 */

const control = "h-8 rounded-sm border border-border bg-surface px-2 text-caption text-ink outline-none focus:border-primary";
const iconButton = "flex size-8 items-center justify-center rounded-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink";

function str(value: JsonValue | undefined, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function Placeholder({ onPick, label }: { onPick: () => void; label: string }) {
  return (
    <button type="button" onClick={onPick} className="flex w-full flex-col items-center gap-2 rounded-tile border-2 border-dashed border-border px-4 py-10 text-small text-ink-secondary hover:border-primary hover:text-primary-strong">
      <ImagePlus className="size-6" aria-hidden="true" />
      {label}
    </button>
  );
}

export function FigureView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const t = useT();
  const media = useEditorMedia();
  const frame = useRef<HTMLDivElement>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const attrs = node.attrs as Record<string, JsonValue>;
  const src = str(attrs.src);
  const align = str(attrs.align, "center");
  const width = dragWidth ?? (typeof attrs.width === "number" ? attrs.width : 100);
  const editable = editor.isEditable;

  const replace = async () => {
    const [picked] = await media.pick();
    if (picked) updateAttributes({ mediaId: picked.id, src: picked.url, alt: str(attrs.alt) || picked.alt });
  };

  const startResize = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const box = frame.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    let latest = width;
    const move = (moveEvent: PointerEvent) => {
      const left = frame.current?.getBoundingClientRect().left ?? box.left;
      latest = Math.round(Math.min(100, Math.max(20, ((moveEvent.clientX - left) / box.width) * 100)));
      setDragWidth(latest);
    };
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      updateAttributes({ width: latest });
      setDragWidth(null);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
  };

  const full = align === "full" || align === "wide";
  return (
    <NodeViewWrapper as="figure" data-drag-handle="" className={cn("editor-figure my-4", full ? "mx-0" : align === "left" ? "mr-auto" : align === "right" ? "ml-auto" : "mx-auto")} style={full ? undefined : { width: `${width}%` }}>
      {src ? (
        <div ref={frame} className={cn("relative", selected && "outline outline-2 outline-offset-2 outline-primary")}>
          {/* eslint-disable-next-line @next/next/no-img-element -- media library image inside the editor */}
          <img src={src} alt={str(attrs.alt)} className="h-auto w-full rounded-card bg-surface-subtle" draggable={false} />
          {selected && editable && !full ? (
            <span role="slider" aria-label={t("editor.image.width")} aria-valuemin={20} aria-valuemax={100} aria-valuenow={width} tabIndex={0} onPointerDown={startResize} className="absolute -right-1.5 top-1/2 h-10 w-3 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-white bg-primary shadow" />
          ) : null}
        </div>
      ) : (
        <Placeholder onPick={replace} label={t("editor.image.choose")} />
      )}
      {editable ? (
        <figcaption contentEditable={false} className={cn("mt-2 grid gap-2", !selected && !str(attrs.caption) && "hidden")}>
          <input value={str(attrs.caption)} onChange={(event) => updateAttributes({ caption: event.target.value.slice(0, 300) })} placeholder={t("editor.image.caption")} aria-label={t("editor.image.caption")} className="w-full border-0 bg-transparent text-center text-small text-ink-subtle outline-none" />
          {selected ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-tile border border-border bg-surface p-2 shadow-card">
              <input value={str(attrs.alt)} onChange={(event) => updateAttributes({ alt: event.target.value.slice(0, 200) })} placeholder={t("editor.image.alt")} aria-label={t("editor.image.alt")} className={cn(control, "min-w-0 flex-1 basis-48", !str(attrs.alt) && "border-warning")} />
              <select value={align} onChange={(event) => updateAttributes({ align: event.target.value })} aria-label={t("editor.image.align")} className={control}>
                {FIGURE_ALIGNS.map((value) => <option key={value} value={value}>{t(`editor.align.${value}`)}</option>)}
              </select>
              {!full ? (
                <select value={String(width)} onChange={(event) => updateAttributes({ width: Number(event.target.value) })} aria-label={t("editor.image.width")} className={control}>
                  {[25, 33, 50, 66, 75, 100].concat([width]).filter((value, index, all) => all.indexOf(value) === index).sort((a, b) => a - b).map((value) => <option key={value} value={value}>{value}%</option>)}
                </select>
              ) : null}
              <button type="button" onClick={() => void replace()} className={iconButton} title={t("editor.image.replace")} aria-label={t("editor.image.replace")}><Replace className="size-4" aria-hidden="true" /></button>
              <button type="button" onClick={deleteNode} className={cn(iconButton, "hover:text-danger")} title={t("editor.image.remove")} aria-label={t("editor.image.remove")}><Trash2 className="size-4" aria-hidden="true" /></button>
            </div>
          ) : null}
        </figcaption>
      ) : str(attrs.caption) ? (
        <figcaption className="mt-2 text-center text-small text-ink-subtle">{str(attrs.caption)}</figcaption>
      ) : null}
    </NodeViewWrapper>
  );
}

function galleryItems(value: JsonValue | undefined): GalleryItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    item && typeof item === "object" && !Array.isArray(item) && typeof item.src === "string"
      ? [{ mediaId: typeof item.mediaId === "string" ? item.mediaId : null, src: item.src, alt: str(item.alt), caption: str(item.caption) }]
      : [],
  );
}

export function GalleryView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const t = useT();
  const media = useEditorMedia();
  const attrs = node.attrs as Record<string, JsonValue>;
  const items = galleryItems(attrs.images);
  const layout = str(attrs.layout, "grid3");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const editable = editor.isEditable;
  const save = (next: GalleryItem[]) => updateAttributes({ images: next.map((item) => ({ ...item })) });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (item) next.splice(to, 0, item);
    save(next);
  };
  const add = async () => {
    const picked = await media.pick({ multiple: true });
    if (picked.length) save([...items, ...picked.map((item) => ({ mediaId: item.id, src: item.url, alt: item.alt, caption: item.caption }))].slice(0, 24));
  };

  return (
    <NodeViewWrapper data-drag-handle="" className={cn("my-4 rounded-tile p-2", selected && "outline outline-2 outline-primary")}>
      {items.length === 0 ? <Placeholder onPick={() => void add()} label={t("editor.gallery.add")} /> : null}
      <ul className={cn("grid gap-2", layout === "grid2" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {items.map((item, index) => (
          <li
            key={`${item.src}-${index}`}
            draggable={editable}
            onDragStart={(event) => {
              event.stopPropagation();
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(index));
              setDragFrom(index);
            }}
            onDragOver={(event) => {
              if (dragFrom === null) return;
              event.preventDefault();
              event.stopPropagation();
            }}
            onDrop={(event) => {
              if (dragFrom === null) return;
              event.preventDefault();
              event.stopPropagation();
              move(dragFrom, index);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            className={cn("group relative overflow-hidden rounded-tile border border-border bg-surface", layout === "mosaic" && index === 0 && "col-span-2 row-span-2", dragFrom === index && "opacity-50")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- media library image inside the editor */}
            <img src={item.src} alt={item.alt} className="aspect-[4/3] h-full w-full object-cover" draggable={false} />
            {editable && selected ? (
              <div contentEditable={false} className="grid gap-1 p-1.5">
                <input value={item.alt} onChange={(event) => save(items.map((entry, position) => (position === index ? { ...entry, alt: event.target.value.slice(0, 200) } : entry)))} placeholder={t("editor.image.alt")} aria-label={t("editor.image.alt")} className={cn(control, !item.alt && "border-warning")} />
                <input value={item.caption} onChange={(event) => save(items.map((entry, position) => (position === index ? { ...entry, caption: event.target.value.slice(0, 300) } : entry)))} placeholder={t("editor.image.caption")} aria-label={t("editor.image.caption")} className={control} />
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} className={cn(iconButton, "disabled:opacity-30")} aria-label={t("editor.gallery.moveLeft")} title={t("editor.gallery.moveLeft")}><ArrowLeft className="size-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => save(items.filter((_, position) => position !== index))} className={cn(iconButton, "hover:text-danger")} aria-label={t("editor.image.remove")} title={t("editor.image.remove")}><Trash2 className="size-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => move(index, index + 1)} disabled={index === items.length - 1} className={cn(iconButton, "disabled:opacity-30")} aria-label={t("editor.gallery.moveRight")} title={t("editor.gallery.moveRight")}><ArrowRight className="size-4" aria-hidden="true" /></button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {editable && selected ? (
        <div contentEditable={false} className="mt-2 flex flex-wrap items-center gap-2 rounded-tile border border-border bg-surface p-2 shadow-card">
          <select value={layout} onChange={(event) => updateAttributes({ layout: event.target.value })} aria-label={t("editor.gallery.layout")} className={control}>
            {GALLERY_LAYOUTS.map((value) => <option key={value} value={value}>{t(`editor.gallery.${value}`)}</option>)}
          </select>
          <input value={str(attrs.caption)} onChange={(event) => updateAttributes({ caption: event.target.value.slice(0, 300) })} placeholder={t("editor.gallery.caption")} aria-label={t("editor.gallery.caption")} className={cn(control, "min-w-0 flex-1")} />
          <button type="button" onClick={() => void add()} className={cn(control, "inline-flex items-center gap-1.5")} disabled={items.length >= 24}><ImagePlus className="size-4" aria-hidden="true" />{t("editor.gallery.addMore")}</button>
          <button type="button" onClick={deleteNode} className={cn(iconButton, "hover:text-danger")} title={t("editor.gallery.remove")} aria-label={t("editor.gallery.remove")}><Trash2 className="size-4" aria-hidden="true" /></button>
        </div>
      ) : null}
    </NodeViewWrapper>
  );
}

export function MediaTextView({ node, updateAttributes, deleteNode, editor }: ReactNodeViewProps) {
  const t = useT();
  const media = useEditorMedia();
  const attrs = node.attrs as Record<string, JsonValue>;
  const src = str(attrs.src);
  const right = str(attrs.imageSide) === "right";
  const pick = async () => {
    const [picked] = await media.pick();
    if (picked) updateAttributes({ mediaId: picked.id, src: picked.url, alt: str(attrs.alt) || picked.alt });
  };
  return (
    <NodeViewWrapper as="section" className="my-4 grid items-center gap-4 rounded-tile border border-dashed border-border p-3 sm:grid-cols-2">
      <div contentEditable={false} className={cn("grid gap-2", right && "sm:order-2")}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- media library image inside the editor
          <img src={src} alt={str(attrs.alt)} className="h-auto w-full rounded-card" draggable={false} />
        ) : (
          <Placeholder onPick={() => void pick()} label={t("editor.image.choose")} />
        )}
        {editor.isEditable ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <input value={str(attrs.alt)} onChange={(event) => updateAttributes({ alt: event.target.value.slice(0, 200) })} placeholder={t("editor.image.alt")} aria-label={t("editor.image.alt")} className={cn(control, "min-w-0 flex-1", src && !str(attrs.alt) && "border-warning")} />
            <button type="button" onClick={() => updateAttributes({ imageSide: right ? "left" : "right" })} className={iconButton} title={t("editor.mediaText.swap")} aria-label={t("editor.mediaText.swap")}>{right ? <ArrowLeft className="size-4" aria-hidden="true" /> : <ArrowRight className="size-4" aria-hidden="true" />}</button>
            {src ? <button type="button" onClick={() => void pick()} className={iconButton} title={t("editor.image.replace")} aria-label={t("editor.image.replace")}><Replace className="size-4" aria-hidden="true" /></button> : null}
            <button type="button" onClick={deleteNode} className={cn(iconButton, "hover:text-danger")} title={t("editor.mediaText.remove")} aria-label={t("editor.mediaText.remove")}><Trash2 className="size-4" aria-hidden="true" /></button>
          </div>
        ) : null}
      </div>
      <NodeViewContent className="editor-media-text-body min-w-0" />
    </NodeViewWrapper>
  );
}

export function TocView({ editor, selected, deleteNode }: ReactNodeViewProps) {
  const t = useT();
  const headings = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const list: { level: number; text: string }[] = [];
      current.state.doc.descendants((child) => {
        if (child.type.name === "heading") {
          const level = Number(child.attrs.level);
          if (level >= 2 && level <= 3) list.push({ level, text: child.textContent });
          return false;
        }
        return true;
      });
      return JSON.stringify(list);
    },
  });
  const items: { level: number; text: string }[] = JSON.parse(headings) as { level: number; text: string }[];
  return (
    <NodeViewWrapper as="nav" data-drag-handle="" className={cn("my-4 rounded-tile border border-border bg-surface-subtle px-5 py-4", selected && "outline outline-2 outline-primary")}>
      <div contentEditable={false} className="flex items-center justify-between">
        <p className="text-small font-semibold uppercase tracking-wide text-ink-subtle">{t("editor.toc.title")}</p>
        {editor.isEditable && selected ? <button type="button" onClick={deleteNode} className={cn(iconButton, "hover:text-danger")} aria-label={t("editor.toc.remove")} title={t("editor.toc.remove")}><Trash2 className="size-4" aria-hidden="true" /></button> : null}
      </div>
      {items.length === 0 ? <p className="mt-2 text-small text-ink-subtle">{t("editor.toc.empty")}</p> : null}
      <ol className="mt-2 grid gap-1 text-[15px]">
        {items.map((item, index) => <li key={`${headingId(item.text)}-${index}`} className={item.level === 3 ? "pl-4 text-ink-secondary" : "text-ink"}>{item.text}</li>)}
      </ol>
    </NodeViewWrapper>
  );
}
