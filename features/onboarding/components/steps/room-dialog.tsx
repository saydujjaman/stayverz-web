"use client";

import { useState } from "react";
import { BoxField } from "@/components/host/form";
import { Dialog } from "@/components/ui/dialog";
import { formatAmount } from "@/lib/format/money";
import { useI18n } from "@/lib/i18n/client";
import type { RoomType } from "@/types/onboarding";
import { useOnboarding } from "../onboarding-context";
import { Chip, SelectField, Stepper } from "../ui";

function digits(value: string): number {
  const cleaned = value.replace(/[^\d]/g, "");
  return cleaned ? Number(cleaned) : 0;
}

export function RoomDialog({ room, isNew, onClose, onSave, onRemove }: { room: RoomType; isNew: boolean; onClose: () => void; onSave: (room: RoomType) => void; onRemove: () => void }) {
  const { draft } = useOnboarding();
  const { t, format } = useI18n();
  const [edit, setEdit] = useState(room);
  const [error, setError] = useState<string | null>(null);
  const { minPrice, maxPrice } = draft.pricing;
  const set = (patch: Partial<RoomType>) => setEdit((current) => ({ ...current, ...patch }));
  const price = (value: number) => (value ? `BDT ${formatAmount(value)}` : "");

  const save = () => {
    if (!edit.name.trim()) return setError(t("roomDialog.nameRequired"));
    if ([edit.weeknightPrice, edit.weekendPrice].some((value) => value < minPrice || value > maxPrice)) {
      return setError(t("roomDialog.priceRange", { min: format.money(minPrice), max: format.money(maxPrice) }));
    }
    onSave({ ...edit, name: edit.name.trim() });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={isNew ? t("roomDialog.addTitle") : t("roomDialog.editTitle")}
      description={isNew ? undefined : room.name}
      className="desktop:w-[min(736px,calc(100vw-48px))]"
      footer={
        <>
          {isNew ? null : (
            <button type="button" onClick={onRemove} className="h-11 rounded-control border border-border px-5 text-[16px] font-semibold text-danger hover:bg-danger-tint">
              {t("roomDialog.remove")}
            </button>
          )}
          <button type="button" onClick={onClose} className="h-11 rounded-control border border-border px-5 text-[16px] font-semibold text-ink hover:bg-surface-subtle">
            {t("roomDialog.cancel")}
          </button>
          <button type="button" onClick={save} className="h-11 rounded-control bg-primary px-5 text-[16px] font-semibold text-primary-foreground hover:bg-primary-strong">
            {t("roomDialog.save")}
          </button>
        </>
      }
    >
      <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-x-6">
        <BoxField label={t("roomDialog.name")} value={edit.name} onChange={(event) => set({ name: event.target.value })} maxLength={80} />
        <SelectField label={t("roomDialog.beds")} value={edit.beds} options={draft.hotel.beds} onChange={(beds) => set({ beds })} />
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="text-body text-ink">{t("roomDialog.numberOfRooms")}</span>
          <Stepper label={t("roomDialog.rooms")} value={edit.rooms} min={1} max={999} onChange={(rooms) => set({ rooms })} />
        </div>
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="text-body text-ink">{t("roomDialog.guestsPerRoom")}</span>
          <Stepper label={t("roomDialog.guests")} value={edit.guests} min={1} max={20} onChange={(guests) => set({ guests })} />
        </div>
        <BoxField label={draft.pricing.categories[0]?.label ?? t("roomDialog.weeknight")} inputMode="numeric" value={price(edit.weeknightPrice)} onChange={(event) => set({ weeknightPrice: digits(event.target.value) })} />
        <BoxField label={draft.pricing.categories[1]?.label ?? t("roomDialog.weekend")} inputMode="numeric" value={price(edit.weekendPrice)} onChange={(event) => set({ weekendPrice: digits(event.target.value) })} />
        <BoxField
          label={t("roomDialog.extraBed")}
          inputMode="numeric"
          value={edit.extraBedPrice ? price(edit.extraBedPrice) : ""}
          onChange={(event) => set({ extraBedPrice: digits(event.target.value) || null })}
        />
        <SelectField label={t("roomDialog.meals")} value={edit.meals} options={draft.hotel.meals} onChange={(meals) => set({ meals })} />
        <SelectField label={t("roomDialog.view")} value={edit.view} options={draft.hotel.views} onChange={(view) => set({ view })} />
        <BoxField label={t("roomDialog.size")} value={edit.size} onChange={(event) => set({ size: event.target.value })} maxLength={30} />
      </div>
      <p className="mt-5 text-[14px] font-semibold text-ink-secondary">{t("roomDialog.inThisRoom")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {draft.hotel.features.map((feature) => {
          const selected = edit.features.includes(feature.value);
          return (
            <Chip
              key={feature.value}
              selected={selected}
              onClick={() => set({ features: selected ? edit.features.filter((item) => item !== feature.value) : [...edit.features, feature.value] })}
            >
              {feature.label}
            </Chip>
          );
        })}
      </div>
      {error ? <p className="mt-4 text-[14px] text-danger">{error}</p> : null}
    </Dialog>
  );
}
