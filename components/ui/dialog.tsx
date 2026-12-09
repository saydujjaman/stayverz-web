"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Dialog from handoff 10.1: centred with a 40 % ink overlay on desktop; below
 * 900 px it becomes a bottom sheet with 24 px top corners. Native dialog element,
 * so focus trapping and Escape come with it.
 */
export function Dialog({ open, onClose, title, description, icon, children, footer, className }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-sheet bg-surface p-0 text-ink shadow-modal backdrop:bg-overlay open:animate-sheet-in",
        "desktop:inset-0 desktop:m-auto desktop:h-fit desktop:w-[min(440px,calc(100vw-48px))] desktop:rounded-card desktop:open:animate-fade-in",
        "[&:not([open])]:hidden",
        className,
      )}
    >
      <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
        <div className="mx-auto -mt-2 mb-4 h-1 w-10 rounded-full bg-border desktop:hidden" aria-hidden="true" />
        {icon ? <div className="mb-4">{icon}</div> : null}
        <h2 id={titleId} className="text-[20px] font-semibold leading-7 tracking-[-0.01em]">
          {title}
        </h2>
        {description ? (
          <p id={descriptionId} className="mt-2 text-body text-ink-secondary">
            {description}
          </p>
        ) : null}
        {children}
        {footer ? <div className="mt-6 flex flex-col-reverse gap-3 desktop:flex-row desktop:justify-end">{footer}</div> : null}
      </div>
    </dialog>
  );
}
