"use client";

/*
 * File: components/admin/preview-dialog.tsx — a dialog that shows what an action will do before staff confirm it.
 *
 * Why: cancelling or changing a booking moves money (a refund, a price difference, the host's payout). Staff must
 * see the API's own figures for exactly the choices they made before anything happens (web Sprint 5).
 *
 * How it works:
 *   1. The dialog opens with its fields (who it is for, new dates …) and the required reason.
 *   2. On opening and after every change, once the required fields are filled, the `preview` server action asks the
 *      API what would happen; the answer is shown as label / value lines (formatted on the server in the staff
 *      member's language). Requests are started from the event handlers (no effect), a short pause apart.
 *   3. The confirm button works only while a preview for the current values is on screen, it does not say the
 *      action is blocked, and the reason has at least 5 characters. Changing a field clears the old preview.
 *   4. The `action` server action then does it; the page refreshes and a toast confirms.
 */
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/lib/i18n/client";
import type { ActionResult } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";

export interface PreviewField {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  options?: { value: string; label: string }[];
  initial?: string;
  required?: boolean;
  helper?: string;
  min?: number | string;
  max?: number | string;
}

/** One line of the preview: a label and an already formatted value. */
export interface PreviewLine {
  label: string;
  value: string;
  tone?: "strong" | "muted" | "success" | "warning";
}

export interface PreviewResult {
  lines: PreviewLine[];
  /** A sentence under the figures, e.g. "The guest pays the difference before the change is made." */
  note?: string | null;
  /** Set when the action cannot be done with these values; the confirm button stays off and this is shown. */
  blocked?: string | null;
}

interface PreviewDialogProps {
  label: string;
  title: string;
  description?: string;
  fields: PreviewField[];
  /** Server action: what would happen with these values (changes nothing). */
  preview: (values: Record<string, string>) => Promise<ActionResult<PreviewResult>>;
  /** Server action: do it. The reason is required and kept in the audit log. */
  action: (values: Record<string, string>, reason: string) => Promise<ActionResult<unknown>>;
  submitLabel: string;
  successMessage: string;
  variant?: ButtonVariant;
  submitVariant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export function PreviewDialog({ label, title, description, fields, preview, action, submitLabel, successMessage, variant = "secondary", submitVariant = "primary", size = "sm", icon }: PreviewDialogProps) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const base = useId();
  const initial = () => Object.fromEntries(fields.map((field) => [field.name, field.initial ?? ""]));
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState<PreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, startSubmit] = useTransition();
  // only the answer to the latest request is shown (an older one may arrive later)
  const latest = useRef(0);

  // pending timer of the next preview request (typing a date should not send one request per key)
  const timer = useRef<number | undefined>(undefined);

  const isComplete = (v: Record<string, string>) => fields.every((field) => !field.required || (v[field.name] ?? "").trim() !== "");
  const complete = isComplete(values);

  /** Asks the API what would happen with these values; called from the event handlers, not from an effect. */
  const requestPreview = (next: Record<string, string>) => {
    window.clearTimeout(timer.current);
    const ticket = ++latest.current;
    setShown(null);
    setPreviewError(null);
    if (!isComplete(next)) {
      setChecking(false);
      return;
    }
    setChecking(true);
    timer.current = window.setTimeout(async () => {
      const outcome = await preview(next);
      if (ticket !== latest.current) return;
      setChecking(false);
      if (outcome.ok) {
        setShown(outcome.data);
        setFieldErrors({});
      } else {
        setPreviewError(outcome.message);
        setFieldErrors(outcome.fieldErrors ?? {});
      }
    }, 300);
  };

  const openDialog = () => {
    const start = initial();
    setValues(start);
    setOpen(true);
    requestPreview(start);
  };
  const close = () => {
    window.clearTimeout(timer.current);
    latest.current++;
    setOpen(false);
    setValues(initial());
    setReason("");
    setShown(null);
    setPreviewError(null);
    setSubmitError(null);
    setFieldErrors({});
    setChecking(false);
  };
  const set = (name: string, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setSubmitError(null);
    requestPreview(next);
  };
  const submit = () =>
    startSubmit(async () => {
      const outcome = await action(values, reason.trim());
      if (!outcome.ok) {
        setSubmitError(outcome.message);
        setFieldErrors(outcome.fieldErrors ?? {});
        return;
      }
      close();
      notify({ tone: "success", message: successMessage });
      router.refresh();
    });

  const ready = shown !== null && !shown.blocked && !checking && reason.trim().length >= 5;

  return (
    <>
      <Button variant={variant} size={size} leadingIcon={icon} onClick={openDialog}>
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={title}
        description={description}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={submitting}>
              {t("admin.actions.cancel")}
            </Button>
            <Button variant={submitVariant} onClick={submit} loading={submitting} disabled={!ready}>
              {submitLabel}
            </Button>
          </>
        }
      >
        <div className="mt-4 flex flex-col gap-4">
          {fields.map((field) => {
            const id = `${base}-${field.name}`;
            const fieldError = fieldErrors[field.name];
            const value = values[field.name] ?? "";
            return (
              <div key={field.name}>
                <label htmlFor={id} className="mb-1.5 block text-small font-semibold text-ink">
                  {field.label}
                  {field.required ? <span className="text-danger"> *</span> : null}
                </label>
                {field.type === "select" ? (
                  <select id={id} value={value} onChange={(event) => set(field.name, event.target.value)} className={controlClasses(Boolean(fieldError))}>
                    {(field.options ?? []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input id={id} type={field.type} value={value} min={field.min} max={field.max} onChange={(event) => set(field.name, event.target.value)} className={controlClasses(Boolean(fieldError))} />
                )}
                {field.helper ? <p className="mt-1 text-caption text-ink-subtle">{field.helper}</p> : null}
                {fieldError ? <p className="mt-1 text-small text-danger">{fieldError}</p> : null}
              </div>
            );
          })}

          {/* the API's answer for the current values */}
          <section aria-live="polite" className="rounded-tile border border-border bg-surface-subtle p-3.5">
            <h3 className="text-small font-semibold text-ink">{t("admin.bookings.previewTitle")}</h3>
            {!complete ? (
              <p className="mt-1 text-small text-ink-subtle">{t("admin.bookings.previewFill")}</p>
            ) : checking ? (
              <p className="mt-1 text-small text-ink-subtle">{t("admin.bookings.previewChecking")}</p>
            ) : previewError ? (
              <p role="alert" className="mt-1 text-small text-danger">{previewError}</p>
            ) : shown ? (
              <>
                <dl className="mt-2 grid gap-1.5 text-small">
                  {shown.lines.map((line) => (
                    <div key={line.label} className={cn("flex justify-between gap-4", line.tone === "strong" && "border-t border-border pt-1.5 font-semibold text-ink")}>
                      <dt className={line.tone === "strong" ? undefined : "text-ink-secondary"}>{line.label}</dt>
                      <dd className={cn("tabular-nums text-right", line.tone === "muted" && "text-ink-subtle", line.tone === "success" && "text-success", line.tone === "warning" && "text-warning")}>{line.value}</dd>
                    </div>
                  ))}
                </dl>
                {shown.note ? <p className="mt-2 text-caption text-ink-secondary">{shown.note}</p> : null}
                {shown.blocked ? <p role="alert" className="mt-2 rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{shown.blocked}</p> : null}
              </>
            ) : null}
          </section>

          <div>
            <label htmlFor={`${base}-reason`} className="mb-1.5 block text-small font-semibold text-ink">
              {t("admin.actions.reasonRequired")}
            </label>
            <textarea id={`${base}-reason`} value={reason} onChange={(event) => setReason(event.target.value)} rows={2} maxLength={500} className={cn(controlClasses(false), "h-auto py-2.5")} />
            <p className="mt-1 text-caption text-ink-subtle">{t("admin.actions.reasonHelp")}</p>
          </div>
          {submitError ? <p role="alert" className="text-small text-danger">{submitError}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
