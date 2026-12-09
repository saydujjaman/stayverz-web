"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

/** Kebab menu of row links (view, manage, history). Closes on outside click and Escape. */
export function RowActions({ label, items }: { label: string; items: { href: string; label: string }[] }) {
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
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative inline-block text-left">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setPlace({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
          setOpen(!open);
        }}
        className={cn("flex size-8 items-center justify-center rounded-sm text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint", open && "bg-surface-subtle text-ink")}
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>
      {open && place ? (
        <ul id={menuId} role="menu" style={{ top: place.top, right: place.right }} className="fixed z-50 min-w-48 overflow-hidden rounded-tile border border-border/80 bg-surface py-1 shadow-popover animate-fade-in">
          {items.map((item) => (
            <li key={item.href} role="none">
              <Link role="menuitem" href={item.href} onClick={() => setOpen(false)} className="block px-3.5 py-2 text-small text-ink hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
