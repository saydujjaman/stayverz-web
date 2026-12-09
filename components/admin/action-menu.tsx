"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type ActionMenuItem =
  | { kind: "link"; label: string; href: string; icon?: ReactNode }
  | { kind: "button"; label: string; onSelect: () => void; icon?: ReactNode; tone?: "danger" }
  | { kind: "separator"; id: string };

/** "More actions" menu of links and commands. Closes on outside click, Escape and scroll. */
export function ActionMenu({ label, items, icon }: { label: string; items: ActionMenuItem[]; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ top: number; right: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    const dismiss = () => setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const row = "flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-small transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none [&_svg]:size-4 [&_svg]:shrink-0";

  return (
    <div ref={root} className="relative inline-block text-left">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setPlace({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) });
          setOpen(!open);
        }}
        className={cn("flex size-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint", open && "bg-surface-subtle text-ink")}
      >
        {icon ?? <MoreHorizontal className="size-4" aria-hidden="true" />}
      </button>
      {open && place ? (
        <ul id={menuId} role="menu" style={{ top: place.top, right: place.right }} className="fixed z-50 max-h-[70dvh] min-w-56 overflow-y-auto rounded-tile border border-border/80 bg-surface py-1 shadow-popover animate-fade-in">
          {items.map((item) =>
            item.kind === "separator" ? (
              <li key={item.id} role="separator" className="my-1 border-t border-border" />
            ) : (
              <li key={item.label} role="none">
                {item.kind === "link" ? (
                  <Link role="menuitem" href={item.href} onClick={() => setOpen(false)} className={cn(row, "text-ink")}>
                    {item.icon}
                    {item.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                    className={cn(row, item.tone === "danger" ? "text-danger" : "text-ink")}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                )}
              </li>
            ),
          )}
        </ul>
      ) : null}
    </div>
  );
}
