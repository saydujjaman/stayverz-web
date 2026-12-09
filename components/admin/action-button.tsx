"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { ActionResult } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";

interface ActionButtonProps {
  /** A server action bound to its target; receives the reason the admin typed. */
  action: (reason: string) => Promise<ActionResult<unknown>>;
  label: string;
  confirmTitle: string;
  confirmBody?: string;
  confirmLabel?: string;
  /** Sensitive actions require a written reason, stored in the audit log. */
  reason?: "required" | "optional" | "none";
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  successMessage: string;
  /** Where to go after success (e.g. a list after delete); otherwise the page refreshes. */
  redirectTo?: string;
  disabled?: boolean;
  className?: string;
}

/** A button that confirms in a dialog, optionally asks for a reason, then runs a server action. */
export function ActionButton({ action, label, confirmTitle, confirmBody, confirmLabel, reason = "optional", variant = "secondary", size = "sm", icon, successMessage, redirectTo, disabled, className }: ActionButtonProps) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { run, pending, error, reset } = useAction(action);
  const id = useId();
  const missing = reason === "required" && text.trim().length < 5;

  const close = () => {
    setOpen(false);
    setText("");
    reset();
  };

  const confirm = async () => {
    const outcome = await run(text.trim());
    if (!outcome.ok) return;
    close();
    notify({ tone: "success", message: successMessage });
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
  };

  return (
    <>
      <Button variant={variant} size={size} leadingIcon={icon} onClick={() => setOpen(true)} disabled={disabled} className={className}>
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={confirmTitle}
        description={confirmBody}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={pending}>
              {t("admin.actions.cancel")}
            </Button>
            <Button variant={variant === "danger" || variant === "destructive" ? "destructive" : "primary"} onClick={confirm} loading={pending} disabled={missing}>
              {confirmLabel ?? label}
            </Button>
          </>
        }
      >
        {reason !== "none" ? (
          <div className="mt-4">
            <label htmlFor={id} className="mb-1.5 block text-small font-semibold text-ink">
              {reason === "required" ? t("admin.actions.reasonRequired") : t("admin.actions.reasonOptional")}
            </label>
            <textarea id={id} value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={500} className={cn(controlClasses(false), "h-auto py-2.5")} />
            <p className="mt-1.5 text-caption text-ink-subtle">{t("admin.actions.reasonHelp")}</p>
          </div>
        ) : null}
        {error ? <p role="alert" className="mt-3 text-small text-danger">{error}</p> : null}
      </Dialog>
    </>
  );
}
