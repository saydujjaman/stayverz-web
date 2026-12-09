"use client";

import { BoxField } from "@/components/host/form";
import { useT } from "@/lib/i18n/client";
import type { OnboardingStep } from "@/types/onboarding";
import { useOnboarding } from "./onboarding-context";
import { Chip, FieldError, Panel } from "./ui";

/**
 * Extra questions the admin adds in Listing setup (custom fields). Rendered
 * from the same definitions the admin Live Preview uses; answers are saved
 * by field id in `values.custom`.
 */
export function CustomFields({ step }: { step: OnboardingStep }) {
  const t = useT();
  const { draft, values, update, errors } = useOnboarding();
  const fields = draft.customFields.filter((field) => field.step === step);
  if (fields.length === 0) return null;
  const answerOf = (id: string) => values.custom.find((item) => item.id === id)?.value ?? "";
  const answer = (id: string, value: string) => update({ custom: [...values.custom.filter((item) => item.id !== id), { id, value }] });
  return (
    <Panel title={t("validation.customFieldsTitle")} className="mt-4">
      <div className="flex flex-col gap-4">
        {fields.map((field) => {
          const value = answerOf(field.id);
          const error = errors[`custom.${field.id}`];
          const label = field.required ? field.label : `${field.label} (${t("validation.optional")})`;
          if (field.type === "boolean" || field.type === "select") {
            const choices = field.type === "boolean" ? [{ value: "true", label: t("validation.customYes") }, { value: "false", label: t("validation.customNo") }] : field.options.map((option) => ({ value: option, label: option }));
            return (
              <fieldset key={field.id}>
                <legend className="text-body font-semibold text-ink">{label}</legend>
                {field.help ? <p className="mt-0.5 text-small text-ink-subtle">{field.help}</p> : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {choices.map((choice) => (
                    <Chip key={choice.value} selected={value === choice.value} onClick={() => answer(field.id, value === choice.value ? "" : choice.value)}>
                      {choice.label}
                    </Chip>
                  ))}
                </div>
                <FieldError message={error} />
              </fieldset>
            );
          }
          return (
            <div key={field.id}>
              <BoxField
                label={label}
                value={value}
                inputMode={field.type === "number" ? "decimal" : undefined}
                onChange={(event) => answer(field.id, event.target.value)}
                error={error}
                maxLength={field.type === "number" ? 12 : 480}
              />
              {field.help ? <p className="mt-1 text-small text-ink-subtle">{field.help}</p> : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
