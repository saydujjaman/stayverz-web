"use client";

import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { omit, slugify } from "@/lib/admin/format";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { ConfigOption, CustomField, ListingConfig, ListingConfigInput } from "@/types/admin";
import { saveListingConfigAction } from "../actions";

const TABS = ["types", "amenities", "rules", "pricing", "locations", "media", "fields"] as const;
type Tab = (typeof TABS)[number];

const TAB_LABEL: Record<Tab, MessageKey> = {
  types: "admin.listingConfig.tab.types",
  amenities: "admin.listingConfig.tab.amenities",
  rules: "admin.listingConfig.tab.rules",
  pricing: "admin.listingConfig.tab.pricing",
  locations: "admin.listingConfig.tab.locations",
  media: "admin.listingConfig.tab.media",
  fields: "admin.listingConfig.tab.fields",
};

const key = (label: string) => slugify(label).replace(/-/g, "_").slice(0, 40);

function move<T>(items: T[], index: number): T[] {
  if (index <= 0) return items;
  const next = [...items];
  [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
  return next;
}

const small = "h-10 rounded-sm border border-border bg-surface px-3 text-small text-ink outline-none focus:border-ink";

function IconButton({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="flex size-9 shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink disabled:opacity-40">
      {children}
    </button>
  );
}

/** Edits a list of options: label, stored value, on/off, order. */
function OptionsEditor({ items, onChange, errors, prefix }: { items: ConfigOption[]; onChange: (next: ConfigOption[]) => void; errors: Record<string, string>; prefix: string }) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const set = (index: number, change: Partial<ConfigOption>) => onChange(items.map((item, position) => (position === index ? { ...item, ...change } : item)));
  return (
    <div className="grid gap-2">
      <ul className="grid gap-2">
        {items.map((item, index) => (
          <li key={`${item.value}-${index}`} className="flex flex-wrap items-center gap-2 rounded-tile border border-border px-3 py-2">
            <input type="checkbox" checked={item.enabled} onChange={(event) => set(index, { enabled: event.target.checked })} aria-label={t("admin.listingConfig.offered", { name: item.label })} className="size-4 accent-primary" />
            <input value={item.label} onChange={(event) => set(index, { label: event.target.value })} aria-label={t("admin.listingConfig.label")} className={cn(small, "min-w-0 flex-1")} maxLength={80} />
            <code className="text-caption text-ink-subtle">{item.value}</code>
            <IconButton label={t("admin.listingConfig.moveUp")} onClick={() => onChange(move(items, index))} disabled={index === 0}>
              <ArrowUp className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t("admin.listingConfig.remove")} onClick={() => onChange(items.filter((_, position) => position !== index))}>
              <Trash2 className="size-4" aria-hidden="true" />
            </IconButton>
            {errors[`${prefix}.${index}.label`] || errors[`${prefix}.${index}.value`] ? <p className="w-full text-caption text-danger">{errors[`${prefix}.${index}.label`] ?? errors[`${prefix}.${index}.value`]}</p> : null}
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const label = draft.trim();
          if (!label || items.some((item) => item.value === key(label))) return;
          onChange([...items, { value: key(label), label, enabled: true }]);
          setDraft("");
        }}
      >
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t("admin.listingConfig.newOption")} aria-label={t("admin.listingConfig.newOption")} className={cn(small, "min-w-0 flex-1")} maxLength={80} />
        <Button type="submit" size="sm" variant="secondary" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.actions.add")}</Button>
      </form>
    </div>
  );
}

function NumberField({ label, value, onChange, error }: { label: string; value: number; onChange: (value: number) => void; error?: string }) {
  return <Input label={label} type="number" value={String(value)} onChange={(event) => onChange(Number(event.target.value))} error={error} />;
}

/** Host Journey preview: a compact rendering of the step the current tab configures. */
function Preview({ config, tab }: { config: ListingConfigInput; tab: Tab }) {
  const t = useT();
  const chips = (options: ConfigOption[]) => (
    <div className="flex flex-wrap gap-2">
      {options.filter((option) => option.enabled).map((option) => (
        <span key={option.value} className="rounded-full border border-border bg-surface px-3 py-1.5 text-small text-ink">{option.label}</span>
      ))}
    </div>
  );
  const fieldsFor = (step: CustomField["step"]) =>
    config.customFields
      .filter((field) => field.enabled && field.step === step)
      .map((field) => (
        <div key={field.id} className="grid gap-1">
          <span className="text-small font-semibold text-ink">
            {field.label}
            {field.required ? " *" : ""}
          </span>
          {field.help ? <span className="text-caption text-ink-subtle">{field.help}</span> : null}
          {field.type === "boolean" ? (
            <div className="flex gap-2">{[t("admin.listingConfig.yes"), t("admin.listingConfig.no")].map((label) => <span key={label} className="rounded-full border border-border px-3 py-1 text-small">{label}</span>)}</div>
          ) : field.type === "select" ? (
            <div className="flex flex-wrap gap-2">{field.options.map((option) => <span key={option} className="rounded-full border border-border px-3 py-1 text-small">{option}</span>)}</div>
          ) : (
            <span className="h-10 rounded-sm border border-border bg-surface" />
          )}
        </div>
      ));
  let body: ReactNode;
  if (tab === "types") {
    body = (
      <>
        <p className="text-small font-semibold text-ink">{t("admin.listingConfig.previewKind")}</p>
        {chips(config.homeTypes)}
        <div className="grid grid-cols-2 gap-2">
          {config.counters.map((counter) => (
            <div key={counter.name} className="rounded-tile border border-border/80 bg-surface shadow-card px-3 py-2">
              <p className="text-small font-medium text-ink">{counter.label}</p>
              <p className="text-caption text-ink-subtle">{counter.min}–{counter.max}</p>
            </div>
          ))}
        </div>
        {fieldsFor("place")}
      </>
    );
  } else if (tab === "amenities") {
    body = (
      <>
        {config.amenityGroups.map((group) => (
          <div key={group.id} className="grid gap-2">
            <p className="text-small font-semibold text-ink">{group.title}</p>
            {chips(group.options)}
          </div>
        ))}
        {fieldsFor("amenities")}
      </>
    );
  } else if (tab === "rules") {
    body = (
      <ul className="grid gap-1.5">
        {config.houseRules.filter((rule) => rule.enabled).map((rule) => (
          <li key={rule.value} className="text-small text-ink">• {rule.label}</li>
        ))}
      </ul>
    );
  } else if (tab === "pricing") {
    body = (
      <>
        <p className="text-caption text-ink-subtle">{t("admin.listingConfig.priceRange", { min: config.pricing.minPrice, max: config.pricing.maxPrice })}</p>
        {config.pricing.discounts.filter((discount) => discount.available).map((discount) => (
          <div key={discount.id} className="flex items-center justify-between gap-3 rounded-tile border border-border/80 bg-surface shadow-card px-3 py-2">
            <span>
              <span className="block text-small font-medium text-ink">{discount.title} · {discount.percent}%</span>
              <span className="text-caption text-ink-subtle">{discount.description}</span>
            </span>
            <span className={cn("h-5 w-9 rounded-full", discount.enabledByDefault ? "bg-ink" : "bg-border")} aria-hidden="true" />
          </div>
        ))}
        {fieldsFor("pricing")}
      </>
    );
  } else if (tab === "locations") {
    body = config.locations.filter((location) => location.enabled).map((location) => (
      <div key={location.district}>
        <p className="text-small font-semibold text-ink">{location.district}</p>
        <p className="text-caption text-ink-subtle">{location.areas.join(" · ")}</p>
      </div>
    ));
  } else if (tab === "media") {
    body = (
      <>
        <div className="grid grid-cols-3 gap-2">{Array.from({ length: Math.min(config.media.minPhotos, 6) }, (_, index) => <span key={index} className="aspect-square rounded-tile bg-surface-subtle" />)}</div>
        <p className="text-caption text-ink-subtle">{t("admin.listingConfig.photoRule", { min: config.media.minPhotos, max: config.media.maxPhotos, mb: config.media.maxFileMb })}</p>
        <p className="text-caption text-ink-subtle">{t("admin.listingConfig.textRule", { title: config.media.titleMax, description: config.media.descriptionMax })}</p>
        {fieldsFor("photos")}
      </>
    );
  } else {
    body = (["place", "amenities", "photos", "pricing"] as const).map((step) => {
      const fields = fieldsFor(step);
      return fields.length ? (
        <div key={step} className="grid gap-3">
          <p className="text-caption font-semibold uppercase tracking-wide text-ink-subtle">{t(`admin.listingConfig.step.${step}`)}</p>
          {fields}
        </div>
      ) : null;
    });
  }
  return (
    <aside className="rounded-card border border-border bg-surface-subtle p-4 wide:sticky wide:top-24">
      <p className="mb-3 text-caption font-semibold uppercase tracking-wide text-ink-subtle">{t("admin.listingConfig.livePreview")}</p>
      <div className="grid gap-4">{body}</div>
    </aside>
  );
}

export function ListingConfigEditor({ initial, editable }: { initial: ListingConfig; editable: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<Tab>("types");
  const [config, setConfig] = useState<ListingConfigInput>(() => omit(initial, ["updatedAt", "updatedBy"]));
  const [reason, setReason] = useState("");
  const [newField, setNewField] = useState("");
  const { run, pending, error, fieldErrors } = useAction(saveListingConfigAction);
  const set = <K extends keyof ListingConfigInput>(name: K, value: ListingConfigInput[K]) => setConfig((current) => ({ ...current, [name]: value }));
  const errorCount = Object.keys(fieldErrors).length;

  let editor: ReactNode;
  if (tab === "types") {
    editor = (
      <div className="grid gap-6">
        <section className="grid gap-2">
          <h3 className="text-small font-semibold text-ink">{t("admin.listingConfig.homeTypes")}</h3>
          {fieldErrors.homeTypes ? <p className="text-caption text-danger">{t("admin.listingConfig.needOneType")}</p> : null}
          <OptionsEditor items={config.homeTypes} onChange={(next) => set("homeTypes", next)} errors={fieldErrors} prefix="homeTypes" />
        </section>
        <section className="grid gap-2">
          <h3 className="text-small font-semibold text-ink">{t("admin.listingConfig.propertyTypes")}</h3>
          <OptionsEditor items={config.propertyTypes} onChange={(next) => set("propertyTypes", next)} errors={fieldErrors} prefix="propertyTypes" />
        </section>
        <section className="grid gap-3">
          <h3 className="text-small font-semibold text-ink">{t("admin.listingConfig.counters")}</h3>
          {config.counters.map((counter, index) => (
            <div key={counter.name} className="grid grid-cols-2 gap-3 rounded-tile border border-border p-3 sm:grid-cols-4">
              <Input label={t("admin.listingConfig.label")} value={counter.label} onChange={(event) => set("counters", config.counters.map((item, position) => (position === index ? { ...item, label: event.target.value } : item)))} />
              <Input label={t("admin.listingConfig.hint")} value={counter.hint} onChange={(event) => set("counters", config.counters.map((item, position) => (position === index ? { ...item, hint: event.target.value } : item)))} />
              <NumberField label={t("admin.listingConfig.min")} value={counter.min} onChange={(value) => set("counters", config.counters.map((item, position) => (position === index ? { ...item, min: value } : item)))} error={fieldErrors[`counters.${index}.min`]} />
              <NumberField label={t("admin.listingConfig.max")} value={counter.max} onChange={(value) => set("counters", config.counters.map((item, position) => (position === index ? { ...item, max: value } : item)))} error={fieldErrors[`counters.${index}.max`]} />
            </div>
          ))}
        </section>
      </div>
    );
  } else if (tab === "amenities") {
    editor = (
      <div className="grid gap-6">
        {config.amenityGroups.map((group, index) => (
          <section key={group.id} className="grid gap-2">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input label={t("admin.listingConfig.groupTitle")} value={group.title} onChange={(event) => set("amenityGroups", config.amenityGroups.map((item, position) => (position === index ? { ...item, title: event.target.value } : item)))} error={fieldErrors[`amenityGroups.${index}.title`]} />
              </div>
              <IconButton label={t("admin.listingConfig.remove")} onClick={() => set("amenityGroups", config.amenityGroups.filter((_, position) => position !== index))}>
                <Trash2 className="size-4" aria-hidden="true" />
              </IconButton>
            </div>
            <OptionsEditor items={group.options} onChange={(next) => set("amenityGroups", config.amenityGroups.map((item, position) => (position === index ? { ...item, options: next } : item)))} errors={fieldErrors} prefix={`amenityGroups.${index}.options`} />
          </section>
        ))}
        <div>
          <Button size="sm" variant="secondary" leadingIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => set("amenityGroups", [...config.amenityGroups, { id: `group_${config.amenityGroups.length + 1}`, title: t("admin.listingConfig.newGroup"), options: [] }])}>
            {t("admin.listingConfig.addGroup")}
          </Button>
        </div>
      </div>
    );
  } else if (tab === "rules") {
    editor = <OptionsEditor items={config.houseRules} onChange={(next) => set("houseRules", next)} errors={fieldErrors} prefix="houseRules" />;
  } else if (tab === "pricing") {
    editor = (
      <div className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField label={t("admin.listingConfig.minPrice")} value={config.pricing.minPrice} onChange={(value) => set("pricing", { ...config.pricing, minPrice: value })} error={fieldErrors["pricing.minPrice"]} />
          <NumberField label={t("admin.listingConfig.maxPrice")} value={config.pricing.maxPrice} onChange={(value) => set("pricing", { ...config.pricing, maxPrice: value })} error={fieldErrors["pricing.maxPrice"]} />
        </div>
        <h3 className="text-small font-semibold text-ink">{t("admin.listingConfig.discounts")}</h3>
        {config.pricing.discounts.map((discount, index) => {
          const update = (change: Partial<typeof discount>) => set("pricing", { ...config.pricing, discounts: config.pricing.discounts.map((item, position) => (position === index ? { ...item, ...change } : item)) });
          return (
            <div key={discount.id} className="grid gap-3 rounded-tile border border-border p-3 sm:grid-cols-2">
              <Input label={t("admin.listingConfig.label")} value={discount.title} onChange={(event) => update({ title: event.target.value })} error={fieldErrors[`pricing.discounts.${index}.title`]} />
              <Input label={t("admin.listingConfig.description")} value={discount.description} onChange={(event) => update({ description: event.target.value })} />
              <NumberField label={t("admin.listingConfig.percent")} value={discount.percent} onChange={(value) => update({ percent: value })} error={fieldErrors[`pricing.discounts.${index}.percent`]} />
              <Input label={t("admin.listingConfig.minNights")} type="number" value={discount.minNights === null ? "" : String(discount.minNights)} onChange={(event) => update({ minNights: event.target.value ? Number(event.target.value) : null })} error={fieldErrors[`pricing.discounts.${index}.minNights`]} />
              <label className="flex items-center gap-2 text-small text-ink"><input type="checkbox" checked={discount.available} onChange={(event) => update({ available: event.target.checked })} className="size-4 accent-primary" />{t("admin.listingConfig.available")}</label>
              <label className="flex items-center gap-2 text-small text-ink"><input type="checkbox" checked={discount.enabledByDefault} onChange={(event) => update({ enabledByDefault: event.target.checked })} className="size-4 accent-primary" />{t("admin.listingConfig.onByDefault")}</label>
            </div>
          );
        })}
      </div>
    );
  } else if (tab === "locations") {
    editor = (
      <div className="grid gap-3">
        {config.locations.map((location, index) => {
          const update = (change: Partial<typeof location>) => set("locations", config.locations.map((item, position) => (position === index ? { ...item, ...change } : item)));
          return (
            <div key={index} className="grid gap-2 rounded-tile border border-border p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
              <Input label={t("admin.listingConfig.district")} value={location.district} onChange={(event) => update({ district: event.target.value })} error={fieldErrors[`locations.${index}.district`]} />
              <Input label={t("admin.listingConfig.areas")} helper={t("admin.listingConfig.commaSeparated")} value={location.areas.join(", ")} onChange={(event) => update({ areas: event.target.value.split(",").map((area) => area.trim()).filter(Boolean) })} />
              <div className="flex items-center gap-1 pb-1">
                <label className="flex items-center gap-2 text-small text-ink"><input type="checkbox" checked={location.enabled} onChange={(event) => update({ enabled: event.target.checked })} className="size-4 accent-primary" />{t("admin.listingConfig.open")}</label>
                <IconButton label={t("admin.listingConfig.remove")} onClick={() => set("locations", config.locations.filter((_, position) => position !== index))}>
                  <Trash2 className="size-4" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          );
        })}
        <div>
          <Button size="sm" variant="secondary" leadingIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => set("locations", [...config.locations, { district: "", areas: [], enabled: true }])}>{t("admin.listingConfig.addDistrict")}</Button>
        </div>
      </div>
    );
  } else if (tab === "media") {
    const media = config.media;
    const update = (change: Partial<typeof media>) => set("media", { ...media, ...change });
    editor = (
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label={t("admin.listingConfig.minPhotos")} value={media.minPhotos} onChange={(value) => update({ minPhotos: value })} error={fieldErrors["media.minPhotos"]} />
        <NumberField label={t("admin.listingConfig.maxPhotos")} value={media.maxPhotos} onChange={(value) => update({ maxPhotos: value })} error={fieldErrors["media.maxPhotos"]} />
        <NumberField label={t("admin.listingConfig.maxFileMb")} value={media.maxFileMb} onChange={(value) => update({ maxFileMb: value })} error={fieldErrors["media.maxFileMb"]} />
        <NumberField label={t("admin.listingConfig.titleMax")} value={media.titleMax} onChange={(value) => update({ titleMax: value })} error={fieldErrors["media.titleMax"]} />
        <NumberField label={t("admin.listingConfig.descriptionMax")} value={media.descriptionMax} onChange={(value) => update({ descriptionMax: value })} error={fieldErrors["media.descriptionMax"]} />
      </div>
    );
  } else {
    editor = (
      <div className="grid gap-3">
        <p className="text-small text-ink-secondary">{t("admin.listingConfig.fieldsHelp")}</p>
        {config.customFields.map((field, index) => {
          const update = (change: Partial<CustomField>) => set("customFields", config.customFields.map((item, position) => (position === index ? { ...item, ...change } : item)));
          return (
            <div key={field.id} className="grid gap-3 rounded-tile border border-border p-3 sm:grid-cols-2">
              <Input label={t("admin.listingConfig.question")} value={field.label} onChange={(event) => update({ label: event.target.value })} error={fieldErrors[`customFields.${index}.label`]} />
              <Input label={t("admin.listingConfig.hint")} value={field.help} onChange={(event) => update({ help: event.target.value })} />
              <label className="grid gap-1.5 text-small font-semibold text-ink">
                {t("admin.listingConfig.fieldType")}
                <select value={field.type} onChange={(event) => update({ type: (["text", "number", "select", "boolean"] as const).find((type) => type === event.target.value) ?? "text" })} className={small}>
                  {(["text", "number", "select", "boolean"] as const).map((type) => <option key={type} value={type}>{t(`admin.listingConfig.type.${type}`)}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-small font-semibold text-ink">
                {t("admin.listingConfig.fieldStep")}
                <select value={field.step} onChange={(event) => update({ step: (["place", "amenities", "photos", "pricing"] as const).find((step) => step === event.target.value) ?? "place" })} className={small}>
                  {(["place", "amenities", "photos", "pricing"] as const).map((step) => <option key={step} value={step}>{t(`admin.listingConfig.step.${step}`)}</option>)}
                </select>
              </label>
              {field.type === "select" ? (
                <div className="sm:col-span-2">
                  <Input label={t("admin.listingConfig.choices")} helper={t("admin.listingConfig.commaSeparated")} value={field.options.join(", ")} onChange={(event) => update({ options: event.target.value.split(",").map((option) => option.trim()).filter(Boolean) })} error={fieldErrors[`customFields.${index}.options`]} />
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-small text-ink"><input type="checkbox" checked={field.required} onChange={(event) => update({ required: event.target.checked })} className="size-4 accent-primary" />{t("admin.listingConfig.required")}</label>
                <label className="flex items-center gap-2 text-small text-ink"><input type="checkbox" checked={field.enabled} onChange={(event) => update({ enabled: event.target.checked })} className="size-4 accent-primary" />{t("admin.listingConfig.shown")}</label>
                <code className="text-caption text-ink-subtle">{field.id}</code>
                <span className="ml-auto flex">
                  <IconButton label={t("admin.listingConfig.moveUp")} onClick={() => set("customFields", move(config.customFields, index))} disabled={index === 0}><ArrowUp className="size-4" aria-hidden="true" /></IconButton>
                  <IconButton label={t("admin.listingConfig.remove")} onClick={() => set("customFields", config.customFields.filter((_, position) => position !== index))}><Trash2 className="size-4" aria-hidden="true" /></IconButton>
                </span>
              </div>
            </div>
          );
        })}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const label = newField.trim();
            const id = key(label);
            if (!label || !id || config.customFields.some((field) => field.id === id)) return;
            set("customFields", [...config.customFields, { id, label, help: "", type: "text", step: "place", required: false, options: [], enabled: true }]);
            setNewField("");
          }}
        >
          <input value={newField} onChange={(event) => setNewField(event.target.value)} placeholder={t("admin.listingConfig.newQuestion")} aria-label={t("admin.listingConfig.newQuestion")} className={cn(small, "min-w-0 flex-1")} maxLength={120} />
          <Button type="submit" size="sm" variant="secondary" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.actions.add")}</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((value) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={cn("h-10 shrink-0 border-b-2 px-3 text-small font-medium", tab === value ? "border-ink text-ink" : "border-transparent text-ink-secondary hover:text-ink")}>
            {t(TAB_LABEL[value])}
          </button>
        ))}
      </div>
      <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_320px]">
        <fieldset disabled={!editable} className="min-w-0 rounded-card border border-border/80 bg-surface shadow-card p-5">
          {editor}
        </fieldset>
        <Preview config={config} tab={tab} />
      </div>
      {editable ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-border bg-surface py-3">
          <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t("admin.actions.reasonOptional")} aria-label={t("admin.actions.reasonOptional")} className={cn(small, "min-w-0 flex-1 wide:max-w-md")} maxLength={500} />
          <Button
            loading={pending}
            onClick={async () => {
              const outcome = await run(config, reason);
              if (outcome.ok) {
                setReason("");
                notify({ tone: "success", message: t("admin.listingConfig.saved") });
                router.refresh();
              }
            }}
          >
            {t("admin.actions.saveChanges")}
          </Button>
          {error ? <p role="alert" className="w-full text-small text-danger">{errorCount ? t("admin.listingConfig.fixErrors", { count: errorCount }) : error}</p> : null}
        </div>
      ) : (
        <p className="text-small text-ink-subtle">{t("admin.settings.readOnly")}</p>
      )}
    </div>
  );
}
