"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { AiAssistButton } from "@/components/admin/ai-assist";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { ActionResult } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import type { AiField } from "@/services/stayverz/assist";

export interface FormDialogField {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "textarea" | "checkboxes";
  options?: { value: string; label: string }[];
  initial?: string;
  required?: boolean;
  helper?: string;
  min?: number;
  max?: number;
  /**
   * Web Sprint 14: the AI icon (rewrite or write). Text areas have it unless this is false; a "text" field gets it
   * only when this names the kind of text. The value tells the AI what the text is (blog, email, promo, …).
   */
  ai?: AiField | false;
}

interface FormDialogProps {
  /** Server action bound to its target. Values arrive as strings (checkboxes: comma-separated). */
  action: (values: Record<string, string>, reason: string) => Promise<ActionResult<unknown>>;
  label: string;
  title: string;
  description?: string;
  fields: FormDialogField[];
  reason?: "required" | "optional" | "none";
  submitLabel?: string;
  successMessage: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  redirectTo?: string;
}

/**
 * A button that opens a small form in a dialog, sends it to a server action
 * and shows the field errors the server returns. Used across the admin
 * operations screens so every workflow has the same validation and feedback.
 */
export function FormDialog({ action, label, title, description, fields, reason = "required", submitLabel, successMessage, variant = "secondary", size = "sm", icon, redirectTo }: FormDialogProps) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const base = useId();
  const initial = () => Object.fromEntries(fields.map((field) => [field.name, field.initial ?? ""]));
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [text, setText] = useState("");
  const { run, pending, error, fieldErrors, reset } = useAction(action);
  const missingField = fields.some((field) => field.required && !(values[field.name] ?? "").trim());
  const missingReason = reason === "required" && text.trim().length < 5;

  const close = () => {
    setOpen(false);
    setValues(initial());
    setText("");
    reset();
  };
  const submit = async () => {
    const outcome = await run(values, text.trim());
    if (!outcome.ok) return;
    close();
    notify({ tone: "success", message: successMessage });
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
  };
  const set = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }));

  return (
    <>
      <Button variant={variant} size={size} leadingIcon={icon} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={title}
        description={description}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={pending}>
              {t("admin.actions.cancel")}
            </Button>
            <Button onClick={submit} loading={pending} disabled={missingField || missingReason}>
              {submitLabel ?? label}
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
                <div className="mb-1.5 flex items-end justify-between gap-2">
                  <label htmlFor={id} className="block text-small font-semibold text-ink">
                    {field.label}
                    {field.required ? <span className="text-danger"> *</span> : null}
                  </label>
                  {/* the AI icon: on every text area, and on single-line fields that ask for it */}
                  {field.type === "textarea" && field.ai !== false ? <AiAssistButton targetId={id} field={field.ai || "other"} /> : field.type === "text" && field.ai ? <AiAssistButton targetId={id} field={field.ai} /> : null}
                </div>
                {field.type === "select" ? (
                  <select id={id} value={value} onChange={(event) => set(field.name, event.target.value)} className={controlClasses(Boolean(fieldError))}>
                    <option value="">{t("admin.ops.choose")}</option>
                    {(field.options ?? []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "textarea" ? (
                  <textarea id={id} value={value} rows={3} maxLength={1000} onChange={(event) => set(field.name, event.target.value)} className={cn(controlClasses(Boolean(fieldError)), "h-auto py-2.5")} />
                ) : field.type === "checkboxes" ? (
                  <div id={id} className="flex flex-wrap gap-x-4 gap-y-2">
                    {(field.options ?? []).map((option) => {
                      const chosen = value ? value.split(",") : [];
                      const checked = chosen.includes(option.value);
                      return (
                        <label key={option.value} className="inline-flex items-center gap-2 text-small text-ink">
                          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={checked} onChange={() => set(field.name, (checked ? chosen.filter((item) => item !== option.value) : [...chosen, option.value]).join(","))} />
                          {option.label}
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <input id={id} type={field.type} value={value} min={field.min} max={field.max} onChange={(event) => set(field.name, event.target.value)} className={controlClasses(Boolean(fieldError))} />
                )}
                {field.helper ? <p className="mt-1 text-caption text-ink-subtle">{field.helper}</p> : null}
                {fieldError ? <p className="mt-1 text-small text-danger">{fieldError}</p> : null}
              </div>
            );
          })}
          {reason !== "none" ? (
            <div>
              <label htmlFor={`${base}-reason`} className="mb-1.5 block text-small font-semibold text-ink">
                {reason === "required" ? t("admin.actions.reasonRequired") : t("admin.actions.reasonOptional")}
              </label>
              <textarea id={`${base}-reason`} value={text} onChange={(event) => setText(event.target.value)} rows={2} maxLength={500} className={cn(controlClasses(false), "h-auto py-2.5")} />
            </div>
          ) : null}
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
