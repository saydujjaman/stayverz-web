"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { WEEK_STARTS_ON } from "@/config/business";
import { addDays, dayOfMonth, maxIsoDate, minIsoDate, weekdayOf, type IsoDate } from "@/lib/dates/iso-date";
import { formatCompactAmount } from "@/lib/format/money";
import { useI18n } from "@/lib/i18n/client";
import type { Formatter } from "@/lib/i18n/format";
import type { MessageKey, Translate } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { CalendarCell } from "@/types/calendar";

const WEEKDAY_NAMES: readonly MessageKey[] = [
  "calendar.weekdaySun",
  "calendar.weekdayMon",
  "calendar.weekdayTue",
  "calendar.weekdayWed",
  "calendar.weekdayThu",
  "calendar.weekdayFri",
  "calendar.weekdaySat",
];

function editable(cell: CalendarCell): boolean {
  return cell.state === "open" || cell.state === "blocked";
}

function describe(cell: CalendarCell, t: Translate, format: Formatter): string {
  const date = format.date(cell.date, "long");
  switch (cell.state) {
    case "past":
      return t("calendar.cellPast", { date });
    case "booked":
      return t("calendar.cellBooked", { date, guest: cell.label ?? t("calendar.aGuest") });
    case "imported":
      return t("calendar.cellImported", { date, source: cell.label ?? t("calendar.anotherSite") });
    case "blocked":
      return t("calendar.cellBlocked", { date });
    case "open":
      return t("calendar.cellOpen", { date, price: cell.price !== null ? format.money(cell.price) : "" });
  }
}

interface MonthGridProps {
  listingId: string;
  cells: CalendarCell[];
}

/**
 * Month grid from handoff 03.1. Click a night, or drag across nights, to open
 * Edit nights (03.2). Booked nights link to the booking; imported nights are
 * read-only. Arrow keys move between nights, Shift+arrow extends the selection.
 */
export function MonthGrid({ listingId, cells }: MonthGridProps) {
  const { t, format } = useI18n();
  const router = useRouter();
  const [anchor, setAnchor] = useState<IsoDate | null>(null);
  const [focus, setFocus] = useState<IsoDate | null>(null);
  const [selection, setSelectionState] = useState<{ start: IsoDate; end: IsoDate } | null>(null);
  const selectionRef = useRef<{ start: IsoDate; end: IsoDate } | null>(null);
  const dragging = useRef(false);
  const cellRefs = useRef(new Map<IsoDate, HTMLButtonElement | HTMLAnchorElement>());

  const byDate = new Map(cells.map((cell) => [cell.date, cell]));
  const first = cells[0];
  const leading = first ? (weekdayOf(first.date) - WEEK_STARTS_ON + 7) % 7 : 0;
  const columns = Array.from({ length: 7 }, (_, index) => WEEKDAY_NAMES[(WEEK_STARTS_ON + index) % 7]);
  const firstFocusable = cells.find(editable)?.date ?? null;

  const setSelection = (next: { start: IsoDate; end: IsoDate } | null) => {
    selectionRef.current = next;
    setSelectionState(next);
  };

  const openEditor = (start: IsoDate, end: IsoDate) => {
    const params = new URLSearchParams({ listing: listingId, start: minIsoDate(start, end), end: maxIsoDate(start, end) });
    router.push(`/host/calendar/nights?${params.toString()}`);
  };

  useEffect(() => {
    const stop = () => {
      if (!dragging.current) return;
      dragging.current = false;
      const current = selectionRef.current;
      if (current) {
        const params = new URLSearchParams({ listing: listingId, start: current.start, end: current.end });
        router.push(`/host/calendar/nights?${params.toString()}`);
      }
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, [listingId, router]);

  const inSelection = (date: IsoDate) => selection !== null && date >= selection.start && date <= selection.end;

  const moveFocus = (from: IsoDate, delta: number, extend: boolean) => {
    const target = addDays(from, delta);
    const cell = byDate.get(target);
    if (!cell || !editable(cell)) return;
    setFocus(target);
    if (extend) {
      const start = anchor ?? from;
      setAnchor(start);
      setSelection({ start: minIsoDate(start, target), end: maxIsoDate(start, target) });
    }
    cellRefs.current.get(target)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent, cell: CalendarCell) => {
    const deltas: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const delta = deltas[event.key];
    if (delta !== undefined) {
      event.preventDefault();
      moveFocus(cell.date, delta, event.shiftKey);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (selection && inSelection(cell.date)) openEditor(selection.start, selection.end);
      else openEditor(cell.date, cell.date);
    }
    if (event.key === "Escape") {
      setSelection(null);
      setAnchor(null);
    }
  };

  const weeksCount = Math.ceil((leading + cells.length) / 7);
  const slots: (CalendarCell | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...cells,
    ...Array.from({ length: weeksCount * 7 - leading - cells.length }, () => null),
  ];

  return (
    <div className="overflow-hidden rounded-tile border border-border bg-surface" role="grid" aria-label={t("calendar.grid")} aria-multiselectable="true">
      <div role="row" className="grid grid-cols-7 border-b border-border">
        {columns.map((name) => (
          <span key={name} role="columnheader" className="px-2 py-2.5 text-small text-ink-secondary desktop:px-3">
            {t(name)}
          </span>
        ))}
      </div>
      {Array.from({ length: weeksCount }, (_, week) => (
        <div role="row" key={week} className={cn("grid grid-cols-7", week > 0 && "border-t border-border")}>
          {slots.slice(week * 7, week * 7 + 7).map((cell, index) => {
            const border = index > 0 ? "border-l border-border" : "";
            if (!cell) return <span key={`empty-${week}-${index}`} role="gridcell" aria-hidden="true" className={cn("h-16 desktop:h-24", border)} />;

            const selected = inSelection(cell.date);
            const tone = {
              past: "bg-surface",
              open: "bg-surface hover:bg-surface-subtle",
              booked: "bg-primary-tint",
              blocked: "bg-surface-subtle",
              imported: "bg-surface-subtle",
            }[cell.state];
            const body = (
              <>
                <span className={cn("block text-small leading-4 desktop:text-[14px] desktop:leading-5", cell.state === "past" ? "text-ink-disabled" : "font-semibold text-ink")}>
                  {format.number(dayOfMonth(cell.date))}
                </span>
                {cell.state === "open" && cell.price !== null ? (
                  <span className="mt-1 block truncate text-[11px] leading-4 text-ink-secondary desktop:text-small">
                    <span className="hidden desktop:inline">{format.money(cell.price)}</span>
                    <span className="desktop:hidden">{formatCompactAmount(cell.price)}</span>
                  </span>
                ) : cell.label && cell.state !== "past" ? (
                  <span
                    className={cn(
                      "mt-1 block truncate text-[11px] leading-4 desktop:text-small",
                      cell.state === "booked" ? "text-primary-strong" : "text-ink-subtle",
                    )}
                  >
                    {cell.state === "blocked" ? (
                      <>
                        <Lock className="size-3.5 desktop:hidden" aria-hidden="true" />
                        <span className="hidden desktop:inline">{cell.label}</span>
                      </>
                    ) : (
                      cell.label
                    )}
                  </span>
                ) : null}
              </>
            );
            const className = cn(
              "block h-16 w-full min-w-0 select-none px-1.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary desktop:h-24 desktop:px-3 desktop:py-3",
              border,
              tone,
              selected && "bg-primary-tint ring-2 ring-inset ring-primary",
            );
            const label = describe(cell, t, format);

            if (cell.state === "booked" && cell.reservationHref) {
              return (
                <span key={cell.date} role="gridcell" className="min-w-0">
                  <Link
                    href={cell.reservationHref}
                    aria-label={label}
                    className={className}
                    ref={(node) => {
                      if (node) cellRefs.current.set(cell.date, node);
                    }}
                  >
                    {body}
                  </Link>
                </span>
              );
            }
            if (!editable(cell)) {
              return (
                <span key={cell.date} role="gridcell" aria-label={label} className={cn(className, "cursor-default")}>
                  {body}
                </span>
              );
            }
            const tabTarget = focus ?? firstFocusable;
            return (
              <span key={cell.date} role="gridcell" aria-selected={selected} className="min-w-0">
                <button
                  type="button"
                  aria-label={label}
                  tabIndex={cell.date === tabTarget ? 0 : -1}
                  ref={(node) => {
                    if (node) cellRefs.current.set(cell.date, node);
                  }}
                  className={className}
                  onPointerDown={(event) => {
                    if (event.pointerType !== "mouse" || event.button !== 0) return;
                    dragging.current = true;
                    setAnchor(cell.date);
                    setSelection({ start: cell.date, end: cell.date });
                  }}
                  onPointerEnter={() => {
                    if (!dragging.current || !anchor) return;
                    setSelection({ start: minIsoDate(anchor, cell.date), end: maxIsoDate(anchor, cell.date) });
                  }}
                  onClick={(event) => {
                    if (event.detail === 0) return;
                    if (event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "mouse") return;
                    openEditor(cell.date, cell.date);
                  }}
                  onFocus={() => setFocus(cell.date)}
                  onKeyDown={(event) => onKeyDown(event, cell)}
                >
                  {body}
                </button>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
