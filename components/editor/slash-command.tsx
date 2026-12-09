"use client";

import { Extension, type Editor, type Range } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import { Suggestion, type SuggestionKeyDownProps, type SuggestionProps } from "@tiptap/suggestion";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { blocksFor, runBlock, type BlockDefinition } from "./commands";
import type { EditorPreset } from "./extensions";
import { BlockIcon } from "./icons";

/*
 * "/" at the start of a line (or after a space) opens a filterable block
 * menu: arrow keys to move, Enter to insert, Escape to close.
 */

interface MenuItem extends BlockDefinition {
  label: string;
}

interface MenuHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

interface MenuProps {
  items: MenuItem[];
  command: (item: MenuItem) => void;
  emptyLabel: string;
}

const SlashMenu = forwardRef<MenuHandle, MenuProps>(function SlashMenu({ items, command, emptyLabel }, ref) {
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [items]);
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === "ArrowDown") {
        setActive((current) => (current + 1) % Math.max(1, items.length));
        return true;
      }
      if (event.key === "ArrowUp") {
        setActive((current) => (current - 1 + items.length) % Math.max(1, items.length));
        return true;
      }
      if (event.key === "Enter") {
        const item = items[active];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));
  return (
    <div role="listbox" className="max-h-80 w-64 overflow-y-auto rounded-tile border border-border bg-surface p-1 shadow-card">
      {items.length === 0 ? <p className="px-3 py-2 text-small text-ink-subtle">{emptyLabel}</p> : null}
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={index === active}
          onMouseEnter={() => setActive(index)}
          onClick={() => command(item)}
          className={cn("flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left text-small", index === active ? "bg-primary-tint text-primary-strong" : "text-ink")}
        >
          <span className="flex size-7 items-center justify-center rounded-sm border border-border bg-surface-subtle"><BlockIcon id={item.id} /></span>
          {item.label}
        </button>
      ))}
    </div>
  );
});

function place(element: HTMLElement, rect: DOMRect | null | undefined): void {
  if (!rect) return;
  const below = window.innerHeight - rect.bottom > 340;
  element.style.position = "fixed";
  element.style.zIndex = "60";
  element.style.left = `${Math.min(rect.left, window.innerWidth - 272)}px`;
  element.style.top = below ? `${rect.bottom + 6}px` : "";
  element.style.bottom = below ? "" : `${window.innerHeight - rect.top + 6}px`;
}

export const SlashCommand = Extension.create<{ preset: EditorPreset; label: (id: string) => string }>({
  name: "slashCommand",
  addOptions() {
    return { preset: "article", label: (id: string) => id };
  },
  addProseMirrorPlugins() {
    const { preset, label } = this.options;
    return [
      Suggestion<MenuItem, MenuItem>({
        editor: this.editor,
        char: "/",
        allowSpaces: false,
        startOfLine: false,
        items: ({ query }) => {
          const text = query.toLowerCase();
          return blocksFor(preset)
            .map((block) => ({ ...block, label: label(block.id) }))
            .filter((block) => !text || block.label.toLowerCase().includes(text) || block.keywords.includes(text))
            .slice(0, 12);
        },
        command: ({ editor, range, props }: { editor: Editor; range: Range; props: MenuItem }) => {
          editor.chain().focus().deleteRange(range).run();
          runBlock(editor, props.id);
        },
        render: () => {
          let renderer: ReactRenderer<MenuHandle, MenuProps> | null = null;
          return {
            onStart: (props: SuggestionProps<MenuItem, MenuItem>) => {
              renderer = new ReactRenderer(SlashMenu, { editor: props.editor, props: { items: props.items, command: props.command, emptyLabel: label("noResults") } });
              document.body.appendChild(renderer.element);
              place(renderer.element, props.clientRect?.());
            },
            onUpdate: (props: SuggestionProps<MenuItem, MenuItem>) => {
              renderer?.updateProps({ items: props.items, command: props.command, emptyLabel: label("noResults") });
              if (renderer) place(renderer.element, props.clientRect?.());
            },
            onKeyDown: (props: SuggestionKeyDownProps) => {
              if (props.event.key === "Escape") {
                renderer?.destroy();
                renderer?.element.remove();
                renderer = null;
                return true;
              }
              return renderer?.ref?.onKeyDown(props) ?? false;
            },
            onExit: () => {
              renderer?.destroy();
              renderer?.element.remove();
              renderer = null;
            },
          };
        },
      }),
    ];
  },
});
