"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface SideSheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Details panel: slides in from the right on desktop and is a bottom sheet below
 * 900 px. Native dialog element, so Escape and focus handling come with it.
 */
export function SideSheet({ open, onClose, title, closeLabel, children, footer }: SideSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[85dvh] w-full max-w-none flex-col overflow-hidden rounded-t-sheet bg-surface p-0 text-ink shadow-modal backdrop:bg-overlay open:animate-sheet-in",
        "desktop:inset-y-0 desktop:left-auto desktop:right-0 desktop:h-dvh desktop:max-h-none desktop:w-[400px] desktop:rounded-none desktop:open:animate-fade-in",
        "[&:not([open])]:hidden",
      )}
    >
      <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border desktop:hidden" aria-hidden="true" />
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <h2 id={titleId} className="min-w-0 truncate text-body font-semibold text-ink">{title}</h2>
        <button type="button" onClick={onClose} aria-label={closeLabel} className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint">
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
      {footer ? <footer className="flex shrink-0 flex-wrap gap-2 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer> : null}
    </dialog>
  );
}
