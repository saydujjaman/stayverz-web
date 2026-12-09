"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SelectField, Toggle } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import type { PlatformSettings, SettingsSection, ThemeSettings } from "@/types/admin";
import { saveSettingsAction, saveThemeAction, saveTranslationAction } from "../actions";

export type SettingField =
  | { key: string; label: MessageKey; type: "number" | "percent" | "text" | "time"; help?: MessageKey }
  | { key: string; label: MessageKey; type: "boolean"; help?: MessageKey }
  | { key: string; label: MessageKey; type: "select"; options: { value: string; label: MessageKey }[]; help?: MessageKey };

type Values = Record<string, string | number | boolean>;

/** One settings section, described by its fields. Sensitive sections ask for a reason. */
export function SettingsForm<S extends SettingsSection>({ section, initial, fields, editable, sensitive }: { section: S; initial: PlatformSettings[S]; fields: SettingField[]; editable: boolean; sensitive: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const start: Values = { ...(initial as unknown as Values) };
  const [values, setValues] = useState<Values>(start);
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors } = useAction(saveSettingsAction);
  const set = (key: string, value: string | number | boolean) => setValues((current) => ({ ...current, [key]: value }));
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(section, values, reason);
        if (outcome.ok) {
          setReason("");
          notify({ tone: "success", message: t("admin.actions.saved") });
          router.refresh();
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const value = values[field.key];
          const help = field.help ? t(field.help) : undefined;
          if (field.type === "boolean") {
            return (
              <div key={field.key} className="sm:col-span-2">
                <Toggle label={t(field.label)} description={help} checked={value === true} onChange={(next) => set(field.key, next)} disabled={!editable} />
              </div>
            );
          }
          if (field.type === "select") {
            return <SelectField key={field.key} label={t(field.label)} helper={help} value={String(value)} onChange={(event) => set(field.key, event.target.value)} disabled={!editable} options={field.options.map((option) => ({ value: option.value, label: t(option.label) }))} error={fieldErrors[field.key]} />;
          }
          if (field.type === "percent") {
            return <Input key={field.key} label={t(field.label)} helper={help ?? t("admin.finance.percentHelp")} type="number" step="0.1" value={String(Math.round(Number(value) * 1000) / 10)} onChange={(event) => set(field.key, Number(event.target.value) / 100)} disabled={!editable} error={fieldErrors[field.key]} />;
          }
          return (
            <Input
              key={field.key}
              label={t(field.label)}
              helper={help}
              type={field.type === "time" ? "time" : field.type === "number" ? "number" : "text"}
              value={String(value)}
              onChange={(event) => set(field.key, field.type === "number" ? Number(event.target.value) : event.target.value)}
              disabled={!editable}
              error={fieldErrors[field.key]}
            />
          );
        })}
      </div>
      {editable ? (
        <div className="grid gap-3 border-t border-border pt-4">
          {sensitive ? <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} helper={t("admin.actions.reasonHelp")} /> : null}
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
          <div>
            <Button type="submit" loading={pending} disabled={sensitive && reason.trim().length < 5}>{t("admin.actions.saveChanges")}</Button>
          </div>
        </div>
      ) : (
        <p className="text-small text-ink-subtle">{t("admin.settings.readOnly")}</p>
      )}
    </form>
  );
}

export function ThemeForm({ initial }: { initial: ThemeSettings }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState(initial);
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors } = useAction(saveThemeAction);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(values, reason);
        if (outcome.ok) {
          setReason("");
          notify({ tone: "success", message: t("admin.settings.themeSaved") });
          router.refresh();
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {(["primary", "accent"] as const).map((key) => (
          <div key={key}>
            <label className="mb-1.5 block text-small font-semibold" htmlFor={`theme-${key}`}>{t(key === "primary" ? "admin.settings.primaryColor" : "admin.settings.accentColor")}</label>
            <div className="flex items-center gap-2">
              <input id={`theme-${key}`} type="color" value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} className="h-11 w-14 cursor-pointer rounded-sm border border-border" />
              <input aria-label={t(key === "primary" ? "admin.settings.primaryColor" : "admin.settings.accentColor")} value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} className="h-11 w-32 rounded-sm border border-border px-3 font-mono text-small" maxLength={7} />
            </div>
            {fieldErrors[key] ? <p className="mt-1 text-caption text-danger">{fieldErrors[key]}</p> : null}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-tile bg-surface-subtle p-4" aria-hidden="true">
        <span className="inline-flex h-[42px] items-center rounded-control px-5 text-button text-white" style={{ background: values.primary }}>{t("admin.settings.previewButton")}</span>
        <span className="inline-flex h-[22px] items-center rounded-[5px] px-2 text-small font-medium text-white" style={{ background: values.accent }}>{t("admin.status.verified")}</span>
      </div>
      <p className="text-caption text-ink-subtle">{t("admin.settings.themeHelp")}</p>
      <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
      {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" loading={pending} disabled={reason.trim().length < 5}>{t("admin.actions.saveChanges")}</Button>
        <Button variant="ghost" onClick={() => setValues({ primary: "#cc4a17", accent: "#0e7c79" })}>{t("admin.settings.resetDefaults")}</Button>
      </div>
    </form>
  );
}

export function TranslationRow({ code, entry }: { code: string; entry: { key: string; english: string } }) {
  const t = useT();
  const { notify } = useToast();
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const { run, pending } = useAction(saveTranslationAction);
  return (
    <li className="grid gap-2 px-5 py-3 wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] wide:items-center">
      <div className="min-w-0">
        <code className="block truncate text-caption text-ink-subtle">{entry.key}</code>
        <p className="text-small text-ink">{entry.english}</p>
      </div>
      <input value={text} onChange={(event) => setText(event.target.value)} aria-label={t("admin.settings.translationFor", { key: entry.key })} className="h-10 rounded-sm border border-border px-3 text-small" disabled={saved} />
      <Button
        size="sm"
        variant={saved ? "ghost" : "secondary"}
        loading={pending}
        disabled={!text.trim() || saved}
        onClick={async () => {
          const outcome = await run(code, entry.key, text);
          if (outcome.ok) setSaved(true);
          else notify({ tone: "error", message: outcome.message });
        }}
      >
        {saved ? t("admin.actions.saved") : t("admin.actions.save")}
      </Button>
    </li>
  );
}
