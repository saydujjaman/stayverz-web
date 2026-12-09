"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { GripVertical, Plus } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import { useT } from "@/lib/i18n/client";

/*
 * Drag-and-drop for whole blocks: a grip appears beside the top-level block
 * under the pointer; dragging it moves the block (ProseMirror's own drag and
 * drop, so undo works). "+" opens the slash menu on a new line below.
 * Keyboard users move blocks with Alt+↑ / Alt+↓.
 */


/** Hands a top-level block to ProseMirror's own drag-and-drop, as if it had been selected and dragged. */
function startDrag(view: EditorView, pos: number, event: DragEvent<HTMLElement>) {
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  const selection = NodeSelection.create(view.state.doc, pos);
  view.dispatch(view.state.tr.setSelection(selection));
  const dom = view.nodeDOM(pos);
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", node.textContent);
  if (dom instanceof HTMLElement) event.dataTransfer.setDragImage(dom, 0, 0);
  view.dragging = { slice: selection.content(), move: true };
}

function endDrag(view: EditorView) {
  view.dragging = null;
}

export function BlockHandle({ editor, container }: { editor: Editor; container: RefObject<HTMLDivElement | null> }) {
  const t = useT();
  const [state, setState] = useState<{ top: number; pos: number } | null>(null);
  const current = useRef<{ top: number; pos: number } | null>(null);

  useEffect(() => {
    const view = editor.view;
    const root = container.current;
    if (!root) return;
    const onMove = (event: MouseEvent) => {
      if (!editor.isEditable) return;
      const box = view.dom.getBoundingClientRect();
      const found = view.posAtCoords({ left: Math.min(Math.max(event.clientX, box.left + 8), box.right - 8), top: event.clientY });
      if (!found) return;
      const $pos = view.state.doc.resolve(found.inside >= 0 ? found.inside : found.pos);
      const depth = Math.min(1, $pos.depth);
      const pos = depth === 0 ? found.inside : $pos.before(1);
      if (pos < 0) return;
      const dom = view.nodeDOM(pos);
      if (!(dom instanceof HTMLElement)) return;
      const top = dom.getBoundingClientRect().top - root.getBoundingClientRect().top;
      if (current.current?.pos === pos && current.current.top === top) return;
      current.current = { top, pos };
      setState({ top, pos });
    };
    const onLeave = (event: MouseEvent) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      current.current = null;
      setState(null);
    };
    root.addEventListener("mousemove", onMove);
    root.addEventListener("mouseleave", onLeave);
    return () => {
      root.removeEventListener("mousemove", onMove);
      root.removeEventListener("mouseleave", onLeave);
    };
  }, [editor, container]);

  if (!state) return null;

  return (
    <div className="absolute -left-1 z-10 hidden items-center desktop:flex" style={{ top: state.top + 2 }} contentEditable={false}>
      <button
        type="button"
        onClick={() => {
          const node = editor.state.doc.nodeAt(state.pos);
          if (!node) return;
          const end = state.pos + node.nodeSize;
          editor.chain().insertContentAt(end, { type: "paragraph", content: [{ type: "text", text: "/" }] }).setTextSelection(end + 2).focus().run();
        }}
        className="flex size-6 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-subtle hover:text-ink"
        aria-label={t("editor.addBlock")}
        title={t("editor.addBlock")}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
      <span
        draggable
        role="button"
        tabIndex={-1}
        aria-label={t("editor.dragBlock")}
        title={t("editor.dragBlock")}
        onDragStart={(event) => startDrag(editor.view, state.pos, event)}
        onDragEnd={() => endDrag(editor.view)}
        className="flex size-6 cursor-grab items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-subtle hover:text-ink active:cursor-grabbing"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </span>
    </div>
  );
}
