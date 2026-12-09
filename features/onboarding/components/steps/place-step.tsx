"use client";

import { Building2, CircleCheck, House, ImageIcon, Info, Lock, MapPin, Plus, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useTransition } from "react";
import { BoxField } from "@/components/host/form";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";
import type { Formatter } from "@/lib/i18n/format";
import type { Translate } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { OnboardingAssistant, RoomType } from "@/types/onboarding";
import { uploadRateCardAction } from "../../actions";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { AssistantBadge, Chip, CountBadge, FieldError, Panel, SelectField, Stepper } from "../ui";

function SwitchBar({ kind, onSwitch }: { kind: "home" | "hotel"; onSwitch: () => void }) {
  const { t } = useI18n();
  const Icon = kind === "home" ? Building2 : House;
  return (
    <div className="flex items-center gap-3 rounded-tile bg-surface-subtle px-4 py-3.5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface text-ink-secondary">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body text-ink">{kind === "home" ? t("placeStep.hotelQuestion") : t("placeStep.homeQuestion")}</p>
        <p className="text-small text-ink-subtle">
          {kind === "home" ? t("placeStep.toBusiness") : t("placeStep.toHome")}
        </p>
      </div>
      <button type="button" onClick={onSwitch} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
        {t("placeStep.switch")}
      </button>
    </div>
  );
}

function WhereIsIt({ filled }: { filled: boolean }) {
  const { t } = useI18n();
  const { values, update, errors } = useOnboarding();
  return (
    <Panel title={<>{t("placeStep.whereIsIt")}{filled ? <AssistantBadge /> : null}</>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <BoxField label={t("placeStep.area")} value={values.area} onChange={(event) => update({ area: event.target.value })} error={errors.area} maxLength={120} />
        <BoxField label={t("placeStep.building")} value={values.building} onChange={(event) => update({ building: event.target.value })} error={errors.building} maxLength={120} />
      </div>
      <div className="relative mt-3 grid h-[150px] grid-cols-[1fr_1fr_0.55fr] grid-rows-2 gap-x-3.5 overflow-hidden rounded-tile" aria-hidden="true">
        <span className="bg-teal-tint" />
        <span className="row-span-1 bg-surface-subtle" />
        <span className="bg-surface-subtle" />
        <span className="flex items-end bg-teal-tint px-2 pb-1.5 text-caption text-teal-strong">{t("placeStep.bay")}</span>
        <span className="bg-surface-subtle" />
        <span className="bg-surface-subtle" />
        <span className="absolute left-3 top-3 rounded-full bg-surface px-2.5 py-1.5 text-small text-ink">{t("placeStep.dragPin")}</span>
        <span className="absolute left-[64%] top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <MapPin className="size-5" />
        </span>
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-control bg-teal-tint px-4 py-2.5 text-[14px] leading-5 text-teal-strong">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {t("placeStep.pinNote")}
      </p>
    </Panel>
  );
}

function HomeFields() {
  const { t } = useI18n();
  const { draft, values, update, errors } = useOnboarding();
  const countOf = (name: string) => values.counters.find((item) => item.name === name)?.value ?? 0;
  const setCount = (name: string, value: number) =>
    update({ counters: values.counters.some((item) => item.name === name) ? values.counters.map((item) => (item.name === name ? { name, value } : item)) : [...values.counters, { name, value }] });

  return (
    <>
      <h2 className="text-h3 text-ink">{t("placeStep.homeHeading")}</h2>
      <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="radiogroup" aria-label={t("placeStep.kindOfPlace")}>
        <div className="grid w-max grid-cols-5 gap-3 sm:w-full">
          {draft.place.homeTypes.map((type) => {
            const selected = values.placeType === type.value;
            return (
              <button
                key={type.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update({ placeType: type.value })}
                className={cn(
                  "w-[150px] rounded-tile border p-2 text-left transition-colors sm:w-auto",
                  selected ? "border-2 border-primary bg-primary-tint p-[7px]" : "border-border bg-surface hover:bg-surface-subtle",
                )}
              >
                <span className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-sm bg-border/80 text-caption font-normal text-ink-secondary">
                  <ImageIcon className="size-[18px]" aria-hidden="true" />
                  {type.label}
                </span>
                <span className={cn("mt-3 flex items-center justify-between px-1 pb-1 text-body font-semibold", selected ? "text-primary-strong" : "text-ink")}>
                  {type.label}
                  {selected ? <CircleCheck className="size-5 fill-primary text-primary-foreground" aria-hidden="true" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <FieldError message={errors.placeType} />
      <div className="mt-4">
        <SwitchBar kind="home" onSwitch={() => update({ kind: "hotel" })} />
      </div>
      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <WhereIsIt filled={draft.filledByAssistant} />
        <Panel title={t("placeStep.howMany")}>
          <ul className="space-y-5">
            {draft.place.counters.map((counter) => (
              <li key={counter.name}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-body text-ink">{counter.label}</p>
                    <p className="text-small text-ink-subtle">{counter.hint}</p>
                  </div>
                  <Stepper label={counter.label} value={countOf(counter.name)} min={counter.min} max={counter.max} onChange={(value) => setCount(counter.name, value)} />
                </div>
                <FieldError message={errors[counter.name]} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

/** The room editor loads only when a host opens it. */
const RoomDialog = dynamic(() => import("./room-dialog").then((module) => module.RoomDialog));

const emptyRoom = (id: string): RoomType => ({
  id,
  name: "",
  beds: "1 double bed",
  rooms: 1,
  guests: 2,
  weeknightPrice: 0,
  weekendPrice: 0,
  extraBedPrice: null,
  meals: "Room only",
  view: "City view",
  size: "",
  features: [],
});

function roomSummary(room: RoomType, featureLabel: (value: string) => string, t: Translate, format: Formatter) {
  const extras = [room.view, ...room.features.slice(0, 1).map(featureLabel), room.meals.toLowerCase()].filter(Boolean);
  return {
    line1: t("placeStep.roomLine", { rooms: format.number(room.rooms), guests: format.number(room.guests), beds: room.beds }),
    line2: extras.join(" · "),
    line3: t("placeStep.priceLine", { weeknight: format.money(room.weeknightPrice), weekend: format.money(room.weekendPrice) }),
  };
}

function HotelFields() {
  const { t, format } = useI18n();
  const { draft, values, update, errors } = useOnboarding();
  const { notify } = useToast();
  const [editing, setEditing] = useState<{ room: RoomType; isNew: boolean } | null>(null);
  const [removing, setRemoving] = useState<RoomType | null>(null);
  const [undo, setUndo] = useState<{ message: string; previous: RoomType[] } | null>(null);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const rooms = values.roomTypes;
  const totalRooms = rooms.reduce((total, room) => total + room.rooms, 0);
  const featureLabel = (value: string) => draft.hotel.features.find((item) => item.value === value)?.label ?? value;
  const hotel = values.hotel;
  const setHotel = (patch: Partial<typeof hotel>) => update({ hotel: { ...hotel, ...patch } });

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  const commit = (next: RoomType[], message: string | null) => {
    if (message) setUndo({ message, previous: rooms });
    update({ roomTypes: next });
  };

  return (
    <>
      <SwitchBar kind="hotel" onSwitch={() => update({ kind: "home" })} />
      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <div className="space-y-6">
          <Panel title={t("placeStep.aboutProperty")}>
            <div className="flex flex-wrap gap-2">
              {draft.hotel.propertyTypes.map((type) => (
                <Chip key={type.value} selected={hotel.propertyType === type.value} onClick={() => setHotel({ propertyType: type.value })}>
                  {type.label}
                </Chip>
              ))}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <BoxField label={t("placeStep.propertyName")} value={hotel.name} onChange={(event) => setHotel({ name: event.target.value })} error={errors.hotelName} maxLength={120} />
              <SelectField label={t("placeStep.rating")} value={hotel.rating} options={draft.hotel.ratings} onChange={(rating) => setHotel({ rating })} />
              <SelectField label={t("placeStep.frontDesk")} value={hotel.frontDesk} options={draft.hotel.frontDesks} onChange={(frontDesk) => setHotel({ frontDesk })} />
              <BoxField label={t("placeStep.floors")} value={hotel.floors} onChange={(event) => setHotel({ floors: event.target.value })} maxLength={60} />
            </div>
          </Panel>
          <WhereIsIt filled={draft.filledByAssistant} />
        </div>
        <Panel title={t("placeStep.roomTypes")} aside={<CountBadge>{t("placeStep.roomTypesCount", { types: format.number(rooms.length), rooms: format.number(totalRooms) })}</CountBadge>}>
          <div className="flex items-center gap-3 rounded-control bg-teal-tint px-4 py-2.5">
            <Upload className="size-4 shrink-0 text-teal-strong" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-[14px] leading-5 text-teal-strong">{t("placeStep.rateCard")}</p>
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
              {t("placeStep.upload")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                const form = new FormData();
                form.append("file", file);
                startUpload(async () => {
                  const result = await uploadRateCardAction(draft.id, form);
                  notify(result.ok ? { tone: "success", message: result.data } : { tone: "error", message: result.message });
                });
              }}
            />
          </div>
          <ul className="mt-3 space-y-3">
            {rooms.map((room) => {
              const summary = roomSummary(room, featureLabel, t, format);
              return (
                <li key={room.id} className="flex gap-3.5 rounded-tile border border-border p-3">
                  <span className="flex h-[72px] w-[88px] shrink-0 items-center justify-center rounded-sm bg-border/80 text-ink-secondary" aria-hidden="true">
                    <ImageIcon className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-semibold text-ink">{room.name}</p>
                    <p className="text-small text-ink-subtle">{summary.line1}</p>
                    <p className="text-small text-ink-subtle">{summary.line2}</p>
                    <p className="text-small text-ink">{summary.line3}</p>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] font-semibold">
                      <button type="button" className="text-primary hover:text-primary-strong" onClick={() => setEditing({ room, isNew: false })}>
                        {t("placeStep.editRoom")}
                      </button>
                      <button
                        type="button"
                        className="text-ink-subtle hover:text-ink"
                        onClick={() => {
                          const copy = { ...room, id: `rt_${Date.now()}`, name: t("placeStep.copyName", { name: room.name }) };
                          commit([...rooms, copy], t("placeStep.added", { name: copy.name }));
                        }}
                      >
                        {t("placeStep.duplicate")}
                      </button>
                      <button type="button" className="text-ink-subtle hover:text-ink" onClick={() => setRemoving(room)}>
                        {t("placeStep.remove")}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => setEditing({ room: emptyRoom(`rt_${Date.now()}`), isNew: true })}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-tile border border-dashed border-ink-disabled text-body font-semibold text-ink hover:bg-surface-subtle"
          >
            <Plus className="size-4" aria-hidden="true" />
            {t("placeStep.addRoomType")}
          </button>
          <FieldError message={errors.roomTypes} />
        </Panel>
      </div>
      <p className="mt-6 flex items-start gap-2 rounded-control bg-teal-tint px-4 py-2.5 text-[14px] leading-5 text-teal-strong">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {t("placeStep.channelNote")}
      </p>

      {editing ? (
        <RoomDialog
          room={editing.room}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onRemove={() => {
            setRemoving(editing.room);
            setEditing(null);
          }}
          onSave={(room) => {
            if (editing.isNew) commit([...rooms, room], t("placeStep.added", { name: room.name }));
            else commit(rooms.map((item) => (item.id === room.id ? room : item)), null);
            setEditing(null);
          }}
        />
      ) : null}
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("placeStep.removeTitle", { name: removing?.name ?? t("placeStep.roomType") })}
        description={removing ? t("placeStep.removeText", { rooms: format.number(removing.rooms) }) : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                if (removing) commit(rooms.filter((item) => item.id !== removing.id), null);
                setRemoving(null);
              }}
              className="h-11 rounded-control border border-border px-5 text-[16px] font-semibold text-danger hover:bg-danger-tint"
            >
              {t("placeStep.remove")}
            </button>
            <button type="button" onClick={() => setRemoving(null)} className="h-11 rounded-control border border-border px-5 text-[16px] font-semibold text-ink hover:bg-surface-subtle">
              {t("placeStep.keep")}
            </button>
          </>
        }
      />
      {undo ? (
        <div role="status" className="fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-3 rounded-tile border border-border bg-surface px-4 py-3 shadow-lg animate-toast-in">
          <CircleCheck className="size-5 text-teal" aria-hidden="true" />
          <span className="text-body font-semibold text-ink">{undo.message}</span>
          <button
            type="button"
            onClick={() => {
              update({ roomTypes: undo.previous });
              setUndo(null);
            }}
            className="text-body font-semibold text-primary hover:text-primary-strong"
          >
            {t("placeStep.undo")}
          </button>
        </div>
      ) : null}
    </>
  );
}

/** S1 Your place, with the hotel or resort path from Switch. */
export function PlaceStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { t } = useI18n();
  const { draft, values } = useOnboarding();
  const hotel = values.kind === "hotel";
  return (
    <StepFrame
      step="place"
      title={hotel ? t("placeStep.hotelTitle") : t("placeStep.homeTitle")}
      subtitle={hotel ? t("placeStep.hotelSubtitle") : t("placeStep.homeSubtitle")}
      assistant={assistant}
      filled={draft.filledByAssistant}
    >
      {hotel ? <HotelFields /> : <HomeFields />}
    </StepFrame>
  );
}
