"use client";

import { Eye, House, Info, Lock, X, Zap } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n/client";
import type { OnboardingAssistant } from "@/types/onboarding";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { Chip, CountBadge, FieldError, Panel, Switch } from "../ui";

const toggleIcons = { camera: Eye, noise: Info, pets: House } as const;

/** S2 Amenities and safety. */
export function AmenitiesStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { draft, values, update, errors } = useOnboarding();
  const { t, format } = useI18n();
  const [custom, setCustom] = useState("");
  const { groups, generator, toggles, note } = draft.amenities;
  const selected = new Set(values.amenities);
  const toggle = (value: string) => {
    const next = selected.has(value) ? values.amenities.filter((item) => item !== value) : [...values.amenities, value];
    update({ amenities: next, generatorCover: value === generator.trigger && selected.has(value) ? null : values.generatorCover });
  };
  const toggleValue = (name: string) => values.toggles.find((item) => item.name === name)?.value ?? false;
  const setToggle = (name: string, value: boolean) =>
    update({ toggles: [...values.toggles.filter((item) => item.name !== name), { name, value }] });

  const addCustom = (event: FormEvent) => {
    event.preventDefault();
    const value = custom.trim().slice(0, 40);
    if (!value || values.customAmenities.includes(value)) return;
    update({ customAmenities: [...values.customAmenities, value] });
    setCustom("");
  };

  return (
    <StepFrame
      step="amenities"
      title={t("amenitiesStep.title")}
      subtitle={t("amenitiesStep.subtitle")}
      assistant={assistant}
      filled={draft.filledByAssistant}
    >
      <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <div className="space-y-6">
          {groups.map((group, index) => (
            <Panel key={group.id} title={group.title} aside={index === 0 ? <CountBadge>{t("amenitiesStep.ticked", { count: format.number(values.amenities.length + values.customAmenities.length) })}</CountBadge> : undefined}>
              <div className="flex flex-wrap gap-2">
                {group.options.map((option) => (
                  <Chip key={option.value} selected={selected.has(option.value)} onClick={() => toggle(option.value)}>
                    {option.label}
                  </Chip>
                ))}
              </div>
              {group.options.some((option) => option.value === generator.trigger) && selected.has(generator.trigger) ? (
                <div className="mt-4 rounded-tile bg-surface-subtle p-3.5">
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                    <Zap className="size-4 text-primary" aria-hidden="true" />
                    {generator.question}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={generator.question}>
                    {generator.options.map((option) => (
                      <Chip key={option.value} selected={values.generatorCover === option.value} onClick={() => update({ generatorCover: option.value })}>
                        {option.label}
                      </Chip>
                    ))}
                  </div>
                  <FieldError message={errors.generatorCover} />
                </div>
              ) : null}
            </Panel>
          ))}
        </div>
        <Panel title={t("amenitiesStep.tellGuests")}>
          <p className="-mt-2 text-[14px] text-ink-subtle">{t("amenitiesStep.shownOnListing")}</p>
          <ul className="mt-5 space-y-5">
            {toggles.map((item) => {
              const Icon = toggleIcons[item.icon];
              return (
                <li key={item.name} className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-ink">{item.title}</span>
                    <span className="block text-small text-ink-subtle">{item.description}</span>
                  </span>
                  <Switch checked={toggleValue(item.name)} onChange={(value) => setToggle(item.name, value)} label={item.title} />
                </li>
              );
            })}
          </ul>
          <p className="mt-6 flex items-start gap-2 rounded-control bg-teal-tint px-4 py-2.5 text-[14px] leading-5 text-teal-strong">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {note}
          </p>
        </Panel>
      </div>
      <Panel title={t("amenitiesStep.missing")} className="mt-6">
        <form onSubmit={addCustom} className="flex gap-2">
          <label htmlFor="custom-amenity" className="sr-only">
            {t("amenitiesStep.addOwn")}
          </label>
          <input
            id="custom-amenity"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            maxLength={40}
            placeholder={t("amenitiesStep.addOwnPlaceholder")}
            className="h-10 min-w-0 flex-1 rounded-sm border border-border px-3.5 text-[14px] text-ink outline-none placeholder:text-ink-subtle focus:border-primary"
          />
          <button type="submit" className="h-10 shrink-0 rounded-sm border border-border px-5 text-[14px] font-semibold text-ink hover:bg-surface-subtle">
            {t("amenitiesStep.add")}
          </button>
        </form>
        {values.customAmenities.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {values.customAmenities.map((item) => (
              <li key={item}>
                <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary bg-primary-tint pl-[15px] pr-2 text-body text-primary-strong">
                  {item}
                  <button
                    type="button"
                    aria-label={t("amenitiesStep.remove", { name: item })}
                    onClick={() => update({ customAmenities: values.customAmenities.filter((entry) => entry !== item) })}
                    className="flex size-6 items-center justify-center rounded-full hover:bg-surface"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
    </StepFrame>
  );
}
