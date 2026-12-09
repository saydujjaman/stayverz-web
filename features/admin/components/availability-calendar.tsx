"use client";

import { ChevronLeft, ChevronRight, Lock, LockOpen } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { addMonths, eachDate, firstDayOfMonth, lastDayOfMonth, weekdayOf, type IsoDate, type IsoMonth } from "@/lib/dates/iso-date";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ListingAvailability } from "@/types/admin";
import { loadAvailabilityAction, setAvailabilityAction, setAvailabilityRangeAction } from "../actions";

type Pending = { kind: "dates"; blocked: boolean } | { kind: "range"; blocked: boolean };

/**
 * Host calendar availability, managed by an admin: pick dates (or a range) and
 * open or block them. Booked nights cannot be changed here.
 */
export function AvailabilityCalendar({ listingId, month: initialMonth, initial, today, editable }: { listingId: string; month: IsoMonth; initial: ListingAvailability; today: IsoDate; editable: boolean }) {
  const { t, format, language } = useI18n();
  const { notify } = useToast();
  const [month, setMonth] = useState(initialMonth);
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState<IsoDate[]>([]);
  const [range, setRange] = useState({ from: "", to: "" });
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();

  const blocked = new Set(data.blocked);
  const booked = new Set(data.booked);
  const days = eachDate(firstDayOfMonth(month), lastDayOfMonth(month));
  const lead = (weekdayOf(days[0]!) + 6) % 7; // Monday first

  const load = (next: IsoMonth) => {
    setMonth(next);
    setSelected([]);
    startLoading(async () => {
      const outcome = await loadAvailabilityAction(listingId, next);
      if (outcome.ok) setData(outcome.data);
      else notify({ tone: "error", message: outcome.message });
    });
  };

  const toggle = (day: IsoDate) => {
    if (!editable || booked.has(day) || day < today) return;
    setSelected((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day]));
  };

  const apply = () => {
    if (!confirm) return;
    setError(null);
    startSaving(async () => {
      const outcome =
        confirm.kind === "dates"
          ? await setAvailabilityAction(listingId, selected.filter((day) => !booked.has(day)), confirm.blocked, reason)
          : await setAvailabilityRangeAction(listingId, range.from, range.to, confirm.blocked, reason);
      if (!outcome.ok) {
        setError(outcome.message);
        return;
      }
      setConfirm(null);
      setReason("");
      setSelected([]);
      notify({ tone: "success", message: confirm.blocked ? t("admin.calendar.blockedDone") : t("admin.calendar.openedDone") });
      const fresh = await loadAvailabilityAction(listingId, month);
      if (fresh.ok) setData(fresh.data);
    });
  };

  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(language.dateLocale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + index))));

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => load(addMonths(month, -1))} className="flex size-9 items-center justify-center rounded-sm border border-border hover:bg-surface-subtle" aria-label={t("admin.calendar.previousMonth")}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <p className="text-[15px] font-semibold text-ink" aria-live="polite">{format.month(month)}</p>
        <button type="button" onClick={() => load(addMonths(month, 1))} className="flex size-9 items-center justify-center rounded-sm border border-border hover:bg-surface-subtle" aria-label={t("admin.calendar.nextMonth")}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className={cn("grid grid-cols-7 gap-1 transition-opacity", loading && "opacity-50")} role="grid" aria-busy={loading}>
        {weekdays.map((name) => (
          <div key={name} className="pb-1 text-center text-caption font-semibold text-ink-subtle">{name}</div>
        ))}
        {Array.from({ length: lead }, (_, index) => <div key={`lead-${index}`} />)}
        {days.map((day) => {
          const isBooked = booked.has(day);
          const isBlocked = blocked.has(day);
          const isSelected = selected.includes(day);
          const past = day < today;
          return (
            <button
              key={day}
              type="button"
              onClick={() => toggle(day)}
              disabled={!editable || isBooked || past}
              aria-pressed={isSelected}
              aria-label={`${format.date(day, "long")}: ${isBooked ? t("admin.calendar.booked") : isBlocked ? t("admin.calendar.blocked") : t("admin.calendar.available")}`}
              className={cn(
                "flex aspect-square min-h-10 flex-col items-center justify-center rounded-sm border text-small transition-colors",
                isBooked ? "border-teal-tint bg-teal-tint text-teal-strong" : isBlocked ? "border-border bg-surface-subtle text-ink-disabled line-through" : "border-border bg-surface text-ink hover:border-ink",
                isSelected && "border-2 border-primary bg-primary-tint text-primary-strong no-underline",
                past && "opacity-40",
              )}
            >
              <span className="font-semibold">{format.number(Number(day.slice(8)))}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-4 text-caption text-ink-subtle">
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] border border-border bg-surface" />{t("admin.calendar.available")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-surface-subtle ring-1 ring-border" />{t("admin.calendar.blocked")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-teal-tint" />{t("admin.calendar.booked")}</span>
      </div>

      {editable ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-small text-ink-secondary">{t("admin.calendar.selected", { count: format.number(selected.length) })}</span>
            <Button size="sm" variant="secondary" leadingIcon={<Lock className="size-4" aria-hidden="true" />} disabled={!selected.length} onClick={() => setConfirm({ kind: "dates", blocked: true })}>{t("admin.calendar.block")}</Button>
            <Button size="sm" variant="secondary" leadingIcon={<LockOpen className="size-4" aria-hidden="true" />} disabled={!selected.length} onClick={() => setConfirm({ kind: "dates", blocked: false })}>{t("admin.calendar.open")}</Button>
          </div>
          <div className="grid gap-3 rounded-tile bg-surface-subtle p-4">
            <p className="text-small font-semibold text-ink">{t("admin.calendar.bulkTitle")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="bulk-from">{t("admin.filters.from")}</label>
              <input id="bulk-from" type="date" min={today} value={range.from} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} className="h-10 rounded-sm border border-border bg-surface px-3 text-small" />
              <span className="text-small text-ink-subtle">–</span>
              <label className="sr-only" htmlFor="bulk-to">{t("admin.filters.to")}</label>
              <input id="bulk-to" type="date" min={range.from || today} value={range.to} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} className="h-10 rounded-sm border border-border bg-surface px-3 text-small" />
              <Button size="sm" variant="secondary" disabled={!range.from || !range.to || range.to < range.from} onClick={() => setConfirm({ kind: "range", blocked: true })}>{t("admin.calendar.blockRange")}</Button>
              <Button size="sm" variant="secondary" disabled={!range.from || !range.to || range.to < range.from} onClick={() => setConfirm({ kind: "range", blocked: false })}>{t("admin.calendar.openRange")}</Button>
            </div>
            <p className="text-caption text-ink-subtle">{t("admin.calendar.bookedUntouched")}</p>
          </div>
        </>
      ) : null}

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm?.blocked ? t("admin.calendar.blockTitle") : t("admin.calendar.openTitle")}
        description={t("admin.calendar.confirmBody")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>{t("admin.actions.cancel")}</Button>
            <Button loading={saving} onClick={apply}>{confirm?.blocked ? t("admin.calendar.block") : t("admin.calendar.open")}</Button>
          </>
        }
      >
        <label className="mt-4 block text-small font-semibold text-ink" htmlFor="calendar-reason">{t("admin.actions.reasonOptional")}</label>
        <textarea id="calendar-reason" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} className={cn(controlClasses(false), "mt-1.5 h-auto py-2.5")} maxLength={500} />
        {error ? <p role="alert" className="mt-2 text-small text-danger">{error}</p> : null}
      </Dialog>
    </div>
  );
}
