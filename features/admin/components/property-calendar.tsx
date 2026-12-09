"use client";

import { AlertTriangle, AlignHorizontalJustifyStart, CalendarDays, ChevronLeft, ChevronRight, Crosshair, ExternalLink, Hash, Lock, MapPin, Phone, Rows3, Rows4, Search, SlidersHorizontal, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type PointerEvent as ReactPointerEvent, type ReactNode, type UIEvent } from "react";
import { SideSheet } from "@/components/admin/side-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { setAvailabilityAction } from "@/features/admin/actions";
import { setCalendarPriceAction } from "@/features/admin/calendar-actions";
import { addDays, addMonths, differenceInDays, monthOf, weekdayOf, type IsoDate, type IsoMonth } from "@/lib/dates/iso-date";
import { useI18n, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { CalendarDay, CalendarFilter, CalendarGrid, CalendarRow, CalendarStay, CalendarView } from "@/types/admin";

const FILTERS: CalendarFilter[] = ["all", "booked", "pending", "blocked", "free"];
const VIEWS: CalendarView[] = ["month", "14", "7"];
/** Width of one night's column for each view: shorter windows get roomier columns. */
const COL_W: Record<CalendarView, number> = { month: 68, "14": 88, "7": 112 };
const PROP_W = { comfortable: 300, compact: 260 } as const;
const ROW_H = { comfortable: 64, compact: 44 } as const;

type Density = keyof typeof ROW_H;
type CellState = CalendarDay["state"] | "past";

const CELL_CLASS: Record<CellState, string> = {
  available: "bg-surface hover:bg-teal-tint/40",
  booked: "bg-teal-tint/60",
  pending: "bg-warning-tint/70",
  blocked: "bg-danger-tint/50 hover:bg-danger-tint/70",
  unavailable: "bg-surface-subtle",
  past: "bg-surface-subtle",
};

const SWATCH: Record<"available" | "booked" | "pending" | "blocked" | "past", string> = {
  available: "border border-border-strong bg-surface",
  booked: "bg-teal",
  pending: "bg-warning",
  blocked: "bg-danger",
  past: "border border-border bg-surface-subtle",
};

// Row density is a personal preference, kept in localStorage.
const DENSITY_KEY = "stayverz.calendar.density";
const densityListeners = new Set<() => void>();
const subscribeDensity = (listener: () => void) => {
  densityListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    densityListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};
const readDensity = (): Density => (window.localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "comfortable");
const writeDensity = (value: Density) => {
  window.localStorage.setItem(DENSITY_KEY, value);
  densityListeners.forEach((listener) => listener());
};

type Cell = { kind: "day"; day: CalendarDay } | { kind: "stay"; stay: CalendarStay; span: number; first: CalendarDay };

/** Merges the nights of each reservation into one cell, so a stay reads as a bar. */
function cellsOf(row: CalendarRow): Cell[] {
  const cells: Cell[] = [];
  for (let index = 0; index < row.days.length; index += 1) {
    const day = row.days[index]!;
    const stay = day.state === "booked" || day.state === "pending" ? row.stays.find((item) => item.checkIn <= day.date && item.checkOut > day.date) : undefined;
    if (!stay) {
      cells.push({ kind: "day", day });
      continue;
    }
    let span = 1;
    while (index + span < row.days.length && row.days[index + span]!.date < stay.checkOut) span += 1;
    cells.push({ kind: "stay", stay, span, first: day });
    index += span - 1;
  }
  return cells;
}

/** The row element around a row's date track. */
const rowOf = (node: HTMLElement) => node.closest<HTMLElement>("[data-row]");

const isWeekend = (date: IsoDate) => weekdayOf(date) === 5 || weekdayOf(date) === 6;
const editable = (day: CalendarDay, today: IsoDate) => day.date >= today && day.state !== "booked" && day.state !== "pending";

interface PropertyCalendarProps {
  grid: CalendarGrid;
  canManage: boolean;
  currentMonth: IsoMonth;
  filter: CalendarFilter;
  search: { q: string; address: string; phone: string; city: string };
  /** The page's current query string values, kept when navigating. */
  params: Record<string, string>;
  /** Base path for links (the host details page reuses the grid). */
  pathname?: string;
  /** Hide the overview toolbar, views and search (used inside Host Details). */
  compact?: boolean;
  view?: CalendarView;
  /** A date to scroll to once (after "Jump to date" changed the month). */
  jumpTo?: string;
}

/**
 * Property-wise calendar. Desktop: the grid scrolls vertically with a sticky date
 * header; each property row scrolls its dates horizontally on its own, and the
 * header (moved by the date bar, header drag, Today and Jump) carries the rows that
 * are lined up with it. Below 900 px: one property at a time, a week per swipe.
 */
export function PropertyCalendar({ grid, canManage, currentMonth, filter, search, params, pathname = "/admin/calendar", compact = false, view = "month", jumpTo }: PropertyCalendarProps) {
  const t = useT();
  const { format } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const tracks = useRef(new Map<string, HTMLDivElement>());
  const written = useRef(new WeakMap<HTMLDivElement, number>());
  const frame = useRef(0);
  const alignLabel = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const visibleLabel = useRef<HTMLSpanElement>(null);
  const scrubber = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const density = useSyncExternalStore(subscribeDensity, readDensity, () => "comfortable" as const);
  const [showFilters, setShowFilters] = useState(Boolean(search.address || search.phone || search.city || filter !== "all"));
  const [focusId, setFocusId] = useState<string | null>(null);
  const [mobileId, setMobileId] = useState<string | null>(null);
  const [listingId, setListingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<IsoDate[]>([]);
  const [anchor, setAnchor] = useState<IsoDate | null>(null);
  const [reason, setReason] = useState("");
  const [price, setPrice] = useState("");
  const [confirmPrice, setConfirmPrice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stay, setStay] = useState<{ stay: CalendarStay; row: CalendarRow } | null>(null);
  const [pending, start] = useTransition();
  const drag = useRef<{ listingId: string; anchor: IsoDate; base: IsoDate[]; moved: boolean } | null>(null);
  const pan = useRef<{ x: number; left: number } | null>(null);

  const colW = compact ? COL_W.month : COL_W[view];
  const propW = PROP_W[density];
  const rowH = ROW_H[density];
  const rows = useMemo(() => (focusId ? grid.rows.filter((item) => item.listingId === focusId) : grid.rows), [grid.rows, focusId]);
  const row = grid.rows.find((item) => item.listingId === listingId) ?? null;
  const mobileRow = grid.rows.find((item) => item.listingId === mobileId) ?? grid.rows[0] ?? null;
  const first = grid.days[0]!;
  const last = grid.days[grid.days.length - 1]!;
  const span = grid.days.length;
  const inWindow = grid.today >= first && grid.today <= last;

  const href = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params);
      next.delete("page");
      next.delete("at");
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [params, pathname],
  );

  const periodHref = (direction: -1 | 1) => (view === "month" || compact ? href({ month: addMonths(grid.month, direction) }) : href({ start: addDays(first, direction * span) }));
  const todayHref = view === "month" || compact ? href({ month: currentMonth }) : href({ start: null });
  const viewHref = (next: CalendarView) => (next === "month" ? href({ view: null, start: null, month: monthOf(first) }) : href({ view: next, month: null, start: view === "month" && !inWindow ? first : null }));
  const title = view === "month" || compact ? format.month(grid.month) : `${format.date(first, "dayMonth")} – ${format.date(last, "dayMonthYear")}`;

  // ------------------------------------------------------------- horizontal position
  //
  // Each property row scrolls its dates on its own. The date header holds the shared
  // position: the date bar, header drag, Today and Jump move it, and every row that
  // is lined up with it moves along. A row the user scrolls by itself leaves the
  // header and stays where it was put; it then shows its own date range, small day
  // numbers in its cells and a button to line up again. All of this is DOM writes,
  // so scrolling never re-renders the grid.

  /** Moves a row by code and remembers the position, so its scroll event is not taken for the user's. */
  const placeRow = useCallback((node: HTMLDivElement, left: number) => {
    node.scrollLeft = left;
    written.current.set(node, node.scrollLeft);
  }, []);

  const rangeText = useCallback(
    (left: number, width: number) => {
      const lastIndex = grid.days.length - 1;
      const from = Math.max(0, Math.min(lastIndex, Math.floor(left / colW)));
      const to = Math.min(lastIndex, Math.max(from, Math.floor((left + width - 1) / colW)));
      return { from: format.date(grid.days[from]!, "dayMonth"), to: format.date(grid.days[to]!, "dayMonth") };
    },
    [grid.days, colW, format],
  );

  /** Repaints the date bar and each row's detached state, labels and arrows. */
  const refresh = useCallback(() => {
    frame.current = 0;
    const head = header.current;
    if (!head) return;
    const shared = head.scrollLeft;
    const overflow = head.scrollWidth > head.clientWidth + 1;
    let detached = 0;
    for (const node of tracks.current.values()) {
      const row = rowOf(node);
      if (!row) continue;
      if (row.dataset.detached === "true" && Math.abs(node.scrollLeft - shared) <= 1) row.dataset.detached = "false";
      const max = node.scrollWidth - node.clientWidth;
      row.dataset.start = node.scrollLeft <= 1 ? "true" : "false";
      row.dataset.end = node.scrollLeft >= max - 1 ? "true" : "false";
      if (row.dataset.detached !== "true") {
        row.removeAttribute("title");
        continue;
      }
      detached += 1;
      const range = rangeText(node.scrollLeft, node.clientWidth);
      const label = row.querySelector<HTMLElement>("[data-range]");
      if (label) label.textContent = `${range.from} – ${range.to}`;
      row.title = t("admin.calendar.rowOffset", { range: `${range.from} – ${range.to}` });
    }

    const bar = thumb.current;
    const box = scrubber.current;
    if (!bar || !box) return;
    box.dataset.overflow = overflow ? "true" : "false";
    box.dataset.detached = detached > 0 ? "true" : "false";
    if (alignLabel.current) alignLabel.current.textContent = t("admin.calendar.alignAll", { count: format.number(detached) });
    const ratio = overflow ? Math.min(1, head.clientWidth / head.scrollWidth) : 1;
    const max = head.scrollWidth - head.clientWidth;
    const position = max > 0 ? shared / max : 0;
    bar.style.width = `${ratio * 100}%`;
    bar.style.left = `${position * (1 - ratio) * 100}%`;
    if (visibleLabel.current) visibleLabel.current.textContent = t("admin.calendar.showing", rangeText(shared, head.clientWidth));
  }, [rangeText, format, t]);

  const schedule = useCallback(() => {
    if (!frame.current) frame.current = window.requestAnimationFrame(refresh);
  }, [refresh]);
  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  /** The header moved: lined-up rows follow in the same frame, so there is no lag between them. */
  const onHeaderScroll = () => {
    const head = header.current;
    if (!head) return;
    for (const node of tracks.current.values()) {
      if (rowOf(node)?.dataset.detached !== "true") placeRow(node, head.scrollLeft);
    }
    schedule();
  };

  /** A row moved: by code (ignore) or by the user (it leaves the header unless it landed on it). */
  const onRowScroll = (event: UIEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    const expected = written.current.get(node);
    if (expected === undefined || Math.abs(node.scrollLeft - expected) > 1) {
      written.current.delete(node);
      const row = rowOf(node);
      if (row) row.dataset.detached = Math.abs(node.scrollLeft - (header.current?.scrollLeft ?? 0)) > 1 ? "true" : "false";
    }
    schedule();
  };

  /** Registers a row's date track; stable, so React calls it only when a row mounts or unmounts. */
  const registerTrack = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const id = node.dataset.listing ?? "";
      tracks.current.set(id, node);
      placeRow(node, header.current?.scrollLeft ?? 0);
      schedule();
      return () => {
        if (tracks.current.get(id) === node) tracks.current.delete(id);
      };
    },
    [placeRow, schedule],
  );

  /** Lines up one row (smoothly) or every row (in step with the header) again. */
  const alignRow = (listing: string) => {
    const node = tracks.current.get(listing);
    if (node) node.scrollTo({ left: header.current?.scrollLeft ?? 0, behavior: "smooth" });
  };
  const alignAll = useCallback(
    (smooth: boolean) => {
      const left = header.current?.scrollLeft ?? 0;
      for (const node of tracks.current.values()) {
        if (smooth) {
          node.scrollTo({ left, behavior: "smooth" });
          continue;
        }
        const row = rowOf(node);
        if (row) row.dataset.detached = "false";
        placeRow(node, left);
      }
      schedule();
    },
    [placeRow, schedule],
  );

  const scrollToDate = useCallback(
    (date: IsoDate, smooth: boolean) => {
      const index = grid.days.indexOf(date);
      if (index < 0) return;
      const left = Math.max(0, (index - 1) * colW);
      // Going to a date is a reset: every row lines up with the header again.
      for (const node of tracks.current.values()) {
        const row = rowOf(node);
        if (row) row.dataset.detached = "false";
      }
      const head = header.current;
      if (head) {
        head.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
        if (!smooth) for (const node of tracks.current.values()) placeRow(node, head.scrollLeft);
      }
      const box = strip.current;
      if (box) box.scrollTo({ left: Math.floor(index / 7) * box.clientWidth, behavior: smooth ? "smooth" : "auto" });
      schedule();
    },
    [grid.days, colW, placeRow, schedule],
  );

  const scrollBy = (nights: number) => header.current?.scrollBy({ left: nights * colW, behavior: "smooth" });
  const scrollRow = (listing: string, nights: number) => tracks.current.get(listing)?.scrollBy({ left: nights * colW, behavior: "smooth" });

  // Start each period at today (or the jumped-to date); repeating it on every refresh would fight the user.
  const positioned = useRef<string | null>(null);
  useLayoutEffect(() => {
    const key = `${first}:${span}`;
    if (positioned.current !== key) {
      positioned.current = key;
      const target = jumpTo && grid.days.includes(jumpTo as IsoDate) ? (jumpTo as IsoDate) : grid.today;
      if (grid.days.includes(target)) scrollToDate(target, false);
      else {
        header.current?.scrollTo({ left: 0 });
        alignAll(false);
      }
    }
    refresh();
  }, [first, span, jumpTo, grid.days, grid.today, scrollToDate, alignAll, refresh]);

  useEffect(() => {
    const head = header.current;
    if (!head) return;
    const observer = new ResizeObserver(() => schedule());
    observer.observe(head);
    return () => observer.disconnect();
  }, [schedule]);

  // Rows come and go with focus and filters; recount the detached ones.
  useEffect(() => schedule(), [rows, schedule]);

  /** Click or drag on the date bar: the thumb's centre follows the pointer. */
  const seek = (event: ReactPointerEvent<HTMLDivElement>) => {
    const head = header.current;
    const rail = track.current;
    if (!head || !rail) return;
    const rect = rail.getBoundingClientRect();
    const ratio = Math.min(1, head.clientWidth / head.scrollWidth);
    const position = (event.clientX - rect.left) / rect.width - ratio / 2;
    head.scrollLeft = (Math.max(0, Math.min(1 - ratio, position)) / Math.max(0.0001, 1 - ratio)) * (head.scrollWidth - head.clientWidth);
  };

  /** Mouse drag on the date header pans the shared dates, like a map. */
  const panStart = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !header.current) return;
    pan.current = { x: event.clientX, left: header.current.scrollLeft };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const panMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pan.current || !header.current) return;
    header.current.scrollLeft = pan.current.left - (event.clientX - pan.current.x);
  };
  const panEnd = () => {
    pan.current = null;
  };

  // ------------------------------------------------------------- selection

  const clear = () => {
    setListingId(null);
    setSelected([]);
    setAnchor(null);
    setError(null);
    setConfirmPrice(false);
  };

  const rangeOf = (target: CalendarRow, a: IsoDate, b: IsoDate) => {
    const [from, to] = a < b ? [a, b] : [b, a];
    return target.days.filter((item) => item.date >= from && item.date <= to && editable(item, grid.today)).map((item) => item.date);
  };

  const pick = (target: CalendarRow, day: CalendarDay, range: boolean) => {
    if (!canManage || !editable(day, grid.today)) return;
    setConfirmPrice(false);
    setError(null);
    if (listingId !== target.listingId) {
      setListingId(target.listingId);
      setSelected([day.date]);
      setAnchor(day.date);
      return;
    }
    if (range && anchor) {
      setSelected([...new Set([...selected, ...rangeOf(target, anchor, day.date)])].sort());
      return;
    }
    setAnchor(day.date);
    setSelected(selected.includes(day.date) ? selected.filter((item) => item !== day.date) : [...selected, day.date].sort());
  };

  const dragStart = (event: ReactPointerEvent<HTMLButtonElement>, target: CalendarRow, day: CalendarDay) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || event.shiftKey || !canManage || !editable(day, grid.today)) return;
    drag.current = { listingId: target.listingId, anchor: day.date, base: listingId === target.listingId ? selected : [], moved: false };
  };
  const dragOver = (target: CalendarRow, day: CalendarDay) => {
    const current = drag.current;
    if (!current || current.listingId !== target.listingId || (!current.moved && day.date === current.anchor)) return;
    current.moved = true;
    setListingId(target.listingId);
    setAnchor(current.anchor);
    setConfirmPrice(false);
    setSelected([...new Set([...current.base, ...rangeOf(target, current.anchor, day.date)])].sort());
  };
  useEffect(() => {
    const stop = () => {
      // The click that ends a drag must not toggle the last night again.
      if (drag.current?.moved) window.setTimeout(() => (drag.current = null), 0);
      else drag.current = null;
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);
  const clickDay = (target: CalendarRow, day: CalendarDay, shift: boolean) => {
    if (drag.current?.moved) return;
    pick(target, day, shift);
  };

  const run = (work: () => Promise<{ ok: true } | { ok: false; message: string }>, done: string) =>
    start(async () => {
      setError(null);
      const outcome = await work();
      if (!outcome.ok) {
        setError(outcome.message);
        return;
      }
      notify({ tone: "success", message: done });
      setReason("");
      setPrice("");
      clear();
      router.refresh();
    });

  const chosen = row ? row.days.filter((day) => selected.includes(day.date)) : [];
  const alreadyBlocked = chosen.filter((day) => day.state === "blocked").length;
  const notBlocked = chosen.length - alreadyBlocked;
  const customPriced = chosen.filter((day) => day.customPrice).length;
  const reasonOk = reason.trim().length >= 5;
  const priceValue = Number(price);
  const priceOk = Number.isInteger(priceValue) && priceValue >= 1 && priceValue <= 1_000_000;
  const navButton = "flex h-9 items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-3 text-small font-semibold text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint";
  const searching = Boolean(search.q || search.address || search.phone);
  const activeFilters = (filter !== "all" ? 1 : 0) + (search.city ? 1 : 0) + (search.address ? 1 : 0) + (search.phone ? 1 : 0);

  const statusChip = (item: CalendarRow) => {
    const live = item.status === "approved" && item.visibility === "listed";
    return (
      <span className={cn("inline-flex h-[18px] shrink-0 items-center rounded-full px-1.5 text-[10px] font-semibold", live ? "bg-teal-tint text-teal-strong" : item.status === "approved" ? "bg-surface-subtle text-ink-secondary" : item.status === "pending" ? "bg-warning-tint text-warning" : "bg-danger-tint text-danger")}>
        {t(item.status === "approved" ? `admin.status.${item.visibility}` : `admin.status.${item.status}`)}
      </span>
    );
  };

  const nightLabel = (item: CalendarRow, day: CalendarDay) => `${item.title}, ${format.date(day.date, "dayMonthYear")}: ${t(`admin.calendar.state.${day.state}`)}, ${format.money(day.price)}`;

  // ------------------------------------------------------------- toolbar

  const toolbar = compact ? (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
      <Link href={periodHref(-1)} aria-label={t("admin.calendar.previousPeriod")} className={cn(navButton, "w-9 px-0")}><ChevronLeft className="size-4" aria-hidden="true" /></Link>
      <p className="min-w-[140px] text-center text-body font-semibold text-ink">{title}</p>
      <Link href={periodHref(1)} aria-label={t("admin.calendar.nextPeriod")} className={cn(navButton, "w-9 px-0")}><ChevronRight className="size-4" aria-hidden="true" /></Link>
      {inWindow ? <button type="button" onClick={() => scrollToDate(grid.today, true)} className={navButton}>{t("admin.calendar.today")}</button> : <Link href={todayHref} className={navButton}>{t("admin.calendar.today")}</Link>}
    </div>
  ) : (
    <div className="grid gap-3 border-b border-border px-3 py-3 desktop:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="mr-auto min-w-0">
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink">{title}</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-caption text-ink-secondary">
            <span>{t("admin.calendar.count", { count: format.number(grid.total) })}</span>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1 text-teal-strong"><CalendarDays className="size-3.5" aria-hidden="true" />{t("admin.calendar.todayIs", { date: format.date(grid.today, "dayMonthYear") })}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href={periodHref(-1)} aria-label={t("admin.calendar.previousPeriod")} title={t("admin.calendar.previousPeriod")} className={cn(navButton, "w-9 px-0")}><ChevronLeft className="size-4" aria-hidden="true" /></Link>
          {inWindow ? (
            <button type="button" onClick={() => scrollToDate(grid.today, true)} className={navButton}>{t("admin.calendar.today")}</button>
          ) : (
            <Link href={todayHref} className={navButton}>{t("admin.calendar.today")}</Link>
          )}
          <Link href={periodHref(1)} aria-label={t("admin.calendar.nextPeriod")} title={t("admin.calendar.nextPeriod")} className={cn(navButton, "w-9 px-0")}><ChevronRight className="size-4" aria-hidden="true" /></Link>
        </div>
        <label className="relative">
          <span className="sr-only">{t("admin.calendar.jumpTo")}</span>
          <input
            type="date"
            title={t("admin.calendar.jumpTo")}
            onChange={(event) => {
              const value = event.target.value as IsoDate;
              if (!value) return;
              if (grid.days.includes(value)) scrollToDate(value, true);
              else router.push(view === "month" ? href({ month: monthOf(value), at: value }) : href({ start: value }));
            }}
            className="h-9 rounded-control border border-border bg-surface px-2.5 text-small text-ink outline-none transition-colors hover:border-border-strong focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06]"
          />
        </label>
        <div className="inline-flex rounded-control border border-border bg-surface-subtle p-0.5" role="group" aria-label={t("admin.calendar.view")}>
          {VIEWS.map((item) => (
            <Link key={item} href={viewHref(item)} aria-current={view === item ? "page" : undefined} className={cn("flex h-8 items-center rounded-[7px] px-3 text-caption font-semibold transition-colors", view === item ? "bg-surface text-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-ink-secondary hover:text-ink")}>
              {t(`admin.calendar.viewName.${item}`)}
            </Link>
          ))}
        </div>
      </div>

      <form action={pathname} method="get" className="flex flex-wrap items-center gap-2">
        {Object.entries(params).filter(([key]) => !["q", "address", "phone", "page", "at"].includes(key)).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <SearchInput name="q" icon={<Search className="size-4" aria-hidden="true" />} defaultValue={search.q} placeholder={t("admin.calendar.search")} className="min-w-[200px] flex-1" />
        {showFilters ? (
          <>
            <SearchInput name="address" icon={<MapPin className="size-4" aria-hidden="true" />} defaultValue={search.address} placeholder={t("admin.calendar.searchAddress")} className="min-w-[180px] flex-1" />
            <SearchInput name="phone" icon={<Phone className="size-4" aria-hidden="true" />} defaultValue={search.phone} placeholder={t("admin.calendar.searchPhone")} inputMode="tel" className="min-w-[160px] flex-1" />
          </>
        ) : (
          <>
            {search.address ? <input type="hidden" name="address" value={search.address} /> : null}
            {search.phone ? <input type="hidden" name="phone" value={search.phone} /> : null}
          </>
        )}
        <Button type="submit" size="sm" variant="dark" className="h-9">{t("admin.calendar.searchButton")}</Button>
        {searching ? <Link href={href({ q: null, address: null, phone: null })} className={cn(navButton, "w-9 px-0")} aria-label={t("admin.calendar.clearSearch")} title={t("admin.calendar.clearSearch")}><X className="size-4" aria-hidden="true" /></Link> : null}
        <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className={cn(navButton, showFilters && "border-ink")}>
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {t("admin.calendar.filters")}
          {activeFilters ? <span className="flex size-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">{format.number(activeFilters)}</span> : null}
        </button>
        <button
          type="button"
          onClick={() => writeDensity(density === "compact" ? "comfortable" : "compact")}
          aria-pressed={density === "compact"}
          aria-label={t(density === "compact" ? "admin.calendar.densityComfortable" : "admin.calendar.densityCompact")}
          title={t(density === "compact" ? "admin.calendar.densityComfortable" : "admin.calendar.densityCompact")}
          className={cn(navButton, "hidden w-9 px-0 desktop:flex")}
        >
          {density === "compact" ? <Rows3 className="size-4" aria-hidden="true" /> : <Rows4 className="size-4" aria-hidden="true" />}
        </button>
      </form>

      {showFilters ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ul className="flex flex-wrap gap-1.5" aria-label={t("admin.calendar.statusFilter")}>
            {FILTERS.map((value) => (
              <li key={value}>
                <Link href={href({ filter: value === "all" ? null : value })} aria-current={filter === value ? "page" : undefined} className={cn("inline-flex h-7 items-center rounded-full border px-3 text-caption font-medium transition-colors", filter === value ? "border-ink bg-ink text-white" : "border-border text-ink-secondary hover:border-border-strong hover:text-ink")}>
                  {t(`admin.calendar.filter.${value}`)}
                </Link>
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-caption text-ink-secondary">
            {t("admin.calendar.city")}
            <select value={search.city} onChange={(event) => router.push(href({ city: event.target.value || null }))} className="h-8 cursor-pointer rounded-control border border-border bg-surface px-2.5 text-small text-ink outline-none hover:border-border-strong focus:border-ink">
              <option value="">{t("admin.common.all")}</option>
              {grid.cities.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );

  // ------------------------------------------------------------- date bar (desktop)

  const dateBar = (
    <div ref={scrubber} data-overflow="false" data-detached="false" className="group/bar hidden flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-surface-subtle/60 px-3 py-2 desktop:flex desktop:px-4">
      <ul className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-ink-secondary" aria-label={t("admin.calendar.legend")}>
        {(["available", "booked", "pending", "blocked", "past"] as const).map((state) => (
          <li key={state} className="flex items-center gap-1.5"><span aria-hidden="true" className={cn("size-2.5 rounded-[3px]", SWATCH[state])} />{t(`admin.calendar.legendState.${state}`)}</li>
        ))}
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />{t("admin.calendar.customPrice")}</li>
      </ul>
      <div className="ml-auto flex min-w-[300px] flex-1 items-center justify-end gap-2 group-data-[overflow=false]/bar:invisible">
        <button type="button" onClick={() => alignAll(true)} className="hidden h-7 shrink-0 items-center gap-1 rounded-full border border-primary/30 bg-primary-tint px-2.5 text-[11px] font-semibold text-primary-strong transition-colors hover:bg-primary-tint/70 group-data-[detached=true]/bar:inline-flex">
          <AlignHorizontalJustifyStart className="size-3.5" aria-hidden="true" />
          <span ref={alignLabel} />
        </button>
        <span ref={visibleLabel} className="min-w-0 truncate text-[11px] font-medium text-ink-secondary tabular-nums" aria-live="polite" />
        <button type="button" onClick={() => scrollBy(-7)} aria-label={t("admin.calendar.earlier")} title={t("admin.calendar.earlier")} className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink"><ChevronLeft className="size-4" aria-hidden="true" /></button>
        <div
          ref={track}
          role="scrollbar"
          aria-controls="property-calendar-grid"
          aria-orientation="horizontal"
          aria-valuenow={0}
          aria-label={t("admin.calendar.scrollDates")}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            seek(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) seek(event);
          }}
          className="relative h-2 w-full min-w-[80px] max-w-[360px] cursor-pointer touch-none rounded-full bg-border/70"
        >
          <div ref={thumb} className="absolute inset-y-0 rounded-full bg-ink-subtle transition-colors hover:bg-ink-secondary" />
        </div>
        <button type="button" onClick={() => scrollBy(7)} aria-label={t("admin.calendar.later")} title={t("admin.calendar.later")} className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink"><ChevronRight className="size-4" aria-hidden="true" /></button>
      </div>
    </div>
  );

  // ------------------------------------------------------------- grid (desktop)

  const hideScrollbar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
  const rowArrow = "absolute top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/95 text-ink-secondary opacity-0 shadow-[0_1px_3px_rgba(16,24,40,0.12)] transition-opacity hover:text-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover/row:opacity-100";

  const table = (
    <div
      ref={scroller}
      id="property-calendar-grid"
      tabIndex={0}
      role="table"
      aria-label={t("admin.calendar.gridLabel", { month: title })}
      className="relative hidden min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain text-caption focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-primary-tint desktop:block"
    >
      <div role="row" className="sticky top-0 z-20 flex border-b border-border bg-surface">
        <div role="columnheader" style={{ width: propW, minWidth: propW }} className="flex h-12 shrink-0 items-center border-r border-border bg-surface px-4 text-left text-caption font-semibold uppercase tracking-[0.04em] text-ink-secondary">
          {focusId ? (
            <button type="button" onClick={() => setFocusId(null)} className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-primary-strong hover:underline">
              {t("admin.calendar.showAll")}<X className="size-3" aria-hidden="true" />
            </button>
          ) : (
            t("admin.calendar.property")
          )}
        </div>
        <div ref={header} onScroll={onHeaderScroll} onPointerDown={panStart} onPointerMove={panMove} onPointerUp={panEnd} onPointerCancel={panEnd} className={cn("min-w-0 flex-1 cursor-grab select-none overflow-x-auto overflow-y-hidden overscroll-x-contain active:cursor-grabbing", hideScrollbar)}>
          <div className="flex" style={{ width: colW * span }}>
            {grid.days.map((day) => {
              const isToday = day === grid.today;
              return (
                <div key={day} role="columnheader" style={{ width: colW, minWidth: colW }} className={cn("flex h-12 flex-col items-center justify-center border-r border-border px-1 text-center", isToday ? "bg-teal text-white" : isWeekend(day) ? "bg-[#F3F7F7] text-ink-secondary" : "bg-surface text-ink-secondary")}>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.06em] opacity-80">{format.date(day, "weekdayShort")}</span>
                  <span className={cn("block text-[15px] font-bold leading-5", isToday ? "text-white" : "text-ink")}>{format.number(Number(day.slice(8)))}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {rows.map((item) => (
        <div key={item.listingId} role="row" data-row="" data-detached="false" data-start="true" data-end="false" className="group/row flex border-b border-border">
          <div role="rowheader" style={{ width: propW, minWidth: propW, height: rowH }} className="flex shrink-0 items-center border-r border-border bg-surface px-3 text-left font-normal transition-shadow group-hover/row:bg-[#FAFAFA] group-data-[detached=true]/row:shadow-[inset_-2px_0_0_var(--color-primary)]">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {item.cover ? (
                <Image src={item.cover} alt="" width={44} height={44} unoptimized className={cn("shrink-0 rounded-[8px] object-cover", density === "compact" ? "size-7" : "size-11")} />
              ) : (
                <span aria-hidden="true" className={cn("shrink-0 rounded-[8px] bg-surface-subtle", density === "compact" ? "size-7" : "size-11")} />
              )}
              <div className="min-w-0 flex-1">
                <Link href={`/admin/listings/${item.listingId}`} title={item.title} className="block truncate text-small font-semibold leading-5 text-ink hover:text-primary-strong hover:underline">{item.title}</Link>
                {density === "compact" ? (
                  <p className="truncate text-[11px] leading-4 text-ink-secondary group-data-[detached=true]/row:hidden">{item.hostName} · <span className="font-semibold text-ink tabular-nums">{format.money(item.nightlyPrice)}</span></p>
                ) : (
                  <>
                    <p className="truncate text-[11px] leading-4 text-ink-secondary">
                      <Link href={`/admin/users/${item.hostId}`} className="hover:underline">{item.hostName}</Link>
                      <span aria-hidden="true"> · </span>
                      {item.location}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-4 group-data-[detached=true]/row:hidden">
                      <span className="font-semibold text-ink tabular-nums">{t("admin.calendar.perNight", { price: format.money(item.nightlyPrice) })}</span>
                      {statusChip(item)}
                    </p>
                  </>
                )}
                <button type="button" onClick={() => alignRow(item.listingId)} title={t("admin.calendar.alignRow")} className={cn("hidden max-w-full items-center gap-1 rounded-full bg-primary-tint px-1.5 text-[10px] font-semibold leading-4 text-primary-strong hover:underline group-data-[detached=true]/row:inline-flex", density === "comfortable" && "mt-0.5")}>
                  <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
                  <span data-range="" className="truncate tabular-nums" />
                  <span className="sr-only">{t("admin.calendar.alignRow")}</span>
                  <AlignHorizontalJustifyStart className="size-3 shrink-0" aria-hidden="true" />
                </button>
              </div>
              {!compact ? (
                <button
                  type="button"
                  onClick={() => setFocusId(focusId === item.listingId ? null : item.listingId)}
                  aria-pressed={focusId === item.listingId}
                  aria-label={t(focusId === item.listingId ? "admin.calendar.showAll" : "admin.calendar.focus")}
                  title={t(focusId === item.listingId ? "admin.calendar.showAll" : "admin.calendar.focus")}
                  className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-ink-subtle opacity-0 transition hover:bg-surface-subtle hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100", focusId === item.listingId && "bg-primary-tint text-primary-strong opacity-100")}
                >
                  <Crosshair className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
          <div className="relative min-w-0 flex-1">
            <div ref={registerTrack} data-listing={item.listingId} onScroll={onRowScroll} className={cn("overflow-x-auto overflow-y-hidden overscroll-x-contain", hideScrollbar)}>
              <div className="flex" style={{ width: colW * span }}>
                {cellsOf(item).map((cell) => {
                  if (cell.kind === "stay") {
                    const isPending = cell.stay.status === "pending";
                    const coversToday = cell.first.date <= grid.today && cell.stay.checkOut > grid.today;
                    const startsBefore = cell.stay.checkIn < cell.first.date;
                    return (
                      <div key={`${cell.stay.reservationId}-${cell.first.date}`} role="cell" style={{ width: colW * cell.span, minWidth: colW * cell.span, height: rowH }} className={cn("flex items-center border-r border-border px-1", isPending ? "bg-warning-tint/30" : "bg-teal-tint/25", coversToday && "shadow-[inset_0_0_0_2px_var(--color-teal)]")}>
                        <button
                          type="button"
                          onClick={() => setStay({ stay: cell.stay, row: item })}
                          title={`${cell.stay.guestName} · ${cell.stay.code} · ${format.date(cell.stay.checkIn, "dayMonth")} → ${format.date(cell.stay.checkOut, "dayMonth")} · ${t(isPending ? "admin.calendar.legendState.pending" : "admin.calendar.legendState.booked")}`}
                          className={cn(
                            "flex w-full items-center gap-1.5 overflow-hidden border-l-[3px] px-2 text-left transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                            startsBefore ? "rounded-r-[6px]" : "rounded-[6px]",
                            density === "compact" ? "h-7" : "h-10",
                            isPending ? "border-warning bg-warning-tint text-warning" : "border-teal bg-teal-tint text-teal-strong",
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-semibold leading-4">{cell.stay.guestName}</span>
                            {density === "comfortable" && cell.span * colW >= 120 ? <span className="flex items-center gap-0.5 truncate text-[10px] leading-4 opacity-80"><Hash className="size-2.5 shrink-0" aria-hidden="true" />{cell.stay.code}</span> : null}
                          </span>
                        </button>
                      </div>
                    );
                  }
                  const day = cell.day;
                  const past = day.date < grid.today;
                  const isToday = day.date === grid.today;
                  const state: CellState = past && day.state !== "blocked" ? "past" : day.state;
                  const isSelected = listingId === item.listingId && selected.includes(day.date);
                  const selectable = canManage && editable(day, grid.today);
                  return (
                    <div key={day.date} role="cell" style={{ minWidth: colW, width: colW, height: rowH }} className={cn("relative shrink-0 border-r border-border p-0", CELL_CLASS[state], isWeekend(day.date) && state === "available" && "bg-[#FAFCFC]", isToday && "bg-teal-tint/30 shadow-[inset_2px_0_0_var(--color-teal),inset_-2px_0_0_var(--color-teal)]", isSelected && "bg-primary-tint/70 shadow-[inset_0_0_0_2px_var(--color-primary)] hover:bg-primary-tint/70")}>
                      <button
                        type="button"
                        disabled={!selectable}
                        aria-pressed={isSelected}
                        aria-label={nightLabel(item, day)}
                        onPointerDown={(event) => dragStart(event, item, day)}
                        onPointerEnter={() => dragOver(item, day)}
                        onClick={(event) => clickDay(item, day, event.shiftKey)}
                        className="flex size-full select-none flex-col items-center justify-center gap-0.5 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:cursor-default"
                      >
                        <span aria-hidden="true" className={cn("pointer-events-none absolute left-1.5 top-1 hidden text-[9px] font-semibold leading-none group-data-[detached=true]/row:block", isToday ? "text-teal-strong" : "text-ink-subtle")}>
                          {format.number(Number(day.date.slice(8)))}
                        </span>
                        {day.state === "blocked" ? (
                          <span className="flex items-center gap-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-danger"><Lock className="size-2.5" aria-hidden="true" />{t("admin.calendar.blockedShort")}</span>
                        ) : (
                          <span className={cn("text-[11px] font-medium", past || day.state === "unavailable" ? "text-ink-disabled" : day.customPrice ? "font-semibold text-primary-strong" : "text-ink-secondary")}>{format.number(day.price)}</span>
                        )}
                        {day.customPrice ? <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" /> : null}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <button type="button" tabIndex={-1} onClick={() => scrollRow(item.listingId, -7)} aria-label={t("admin.calendar.rowEarlier", { title: item.title })} title={t("admin.calendar.earlier")} className={cn(rowArrow, "left-1.5 group-data-[start=true]/row:hidden")}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button type="button" tabIndex={-1} onClick={() => scrollRow(item.listingId, 7)} aria-label={t("admin.calendar.rowLater", { title: item.title })} title={t("admin.calendar.later")} className={cn(rowArrow, "right-1.5 group-data-[end=true]/row:hidden")}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
      {rows.length === 0 ? <p className="p-8 text-center text-small text-ink-subtle">{t("admin.calendar.empty")}</p> : null}
    </div>
  );

  // ------------------------------------------------------------- mobile (one property, a week per swipe)

  const weeks: CalendarDay[][] = [];
  if (mobileRow) for (let index = 0; index < mobileRow.days.length; index += 7) weeks.push(mobileRow.days.slice(index, index + 7));
  const mobileStays = mobileRow ? mobileRow.stays.filter((item) => item.checkOut > first && item.checkIn <= last) : [];

  const mobile = mobileRow ? (
    <div className="grid gap-3 p-3 desktop:hidden">
      <label className="grid gap-1">
        <span className="text-caption font-semibold text-ink-secondary">{t("admin.calendar.chooseProperty")}</span>
        <select
          value={mobileRow.listingId}
          onChange={(event) => {
            setMobileId(event.target.value);
            clear();
          }}
          className="h-11 w-full cursor-pointer rounded-control border border-border bg-surface px-3 text-small font-semibold text-ink outline-none focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06]"
        >
          {grid.rows.map((item) => <option key={item.listingId} value={item.listingId}>{item.title}</option>)}
        </select>
      </label>

      <div className="flex items-center gap-3 rounded-tile border border-border/80 bg-surface shadow-card p-2.5">
        {mobileRow.cover ? <Image src={mobileRow.cover} alt="" width={56} height={56} unoptimized className="size-14 shrink-0 rounded-[10px] object-cover" /> : <span aria-hidden="true" className="size-14 shrink-0 rounded-[10px] bg-surface-subtle" />}
        <div className="min-w-0 flex-1">
          <Link href={`/admin/listings/${mobileRow.listingId}`} className="line-clamp-1 text-small font-semibold text-ink hover:underline">{mobileRow.title}</Link>
          <p className="truncate text-caption text-ink-secondary">{mobileRow.hostName} · {mobileRow.location}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-caption"><span className="font-semibold text-ink tabular-nums">{t("admin.calendar.perNight", { price: format.money(mobileRow.nightlyPrice) })}</span>{statusChip(mobileRow)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-tile border border-border/80 bg-surface shadow-card">
        <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-1.5">
          <button type="button" onClick={() => strip.current?.scrollBy({ left: -(strip.current.clientWidth), behavior: "smooth" })} aria-label={t("admin.calendar.previousWeek")} className="flex size-9 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-subtle"><ChevronLeft className="size-4" aria-hidden="true" /></button>
          <span className="text-caption font-semibold text-ink">{title}</span>
          <button type="button" onClick={() => strip.current?.scrollBy({ left: strip.current.clientWidth, behavior: "smooth" })} aria-label={t("admin.calendar.nextWeek")} className="flex size-9 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-subtle"><ChevronRight className="size-4" aria-hidden="true" /></button>
        </div>
        <div ref={strip} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {weeks.map((week) => (
            <ol key={week[0]!.date} className="grid w-full shrink-0 snap-start grid-cols-7 gap-1 p-2">
              {week.map((day) => {
                const past = day.date < grid.today;
                const isToday = day.date === grid.today;
                const held = mobileRow.stays.find((item) => item.checkIn <= day.date && item.checkOut > day.date);
                const isSelected = listingId === mobileRow.listingId && selected.includes(day.date);
                const state: CellState = past && day.state !== "blocked" ? "past" : day.state;
                return (
                  <li key={day.date}>
                    <button
                      type="button"
                      disabled={!held && !(canManage && editable(day, grid.today))}
                      aria-pressed={held ? undefined : isSelected}
                      aria-label={nightLabel(mobileRow, day)}
                      onClick={() => (held ? setStay({ stay: held, row: mobileRow }) : pick(mobileRow, day, false))}
                      className={cn(
                        "flex h-[68px] w-full flex-col items-center justify-center gap-0.5 rounded-[10px] border text-center tabular-nums transition-colors disabled:cursor-default",
                        state === "booked" ? "border-teal/40 bg-teal-tint text-teal-strong" : state === "pending" ? "border-warning/40 bg-warning-tint text-warning" : state === "blocked" ? "border-danger/30 bg-danger-tint/70 text-danger" : state === "available" ? "border-border bg-surface text-ink" : "border-transparent bg-surface-subtle text-ink-disabled",
                        isToday && "ring-2 ring-teal",
                        isSelected && "border-primary bg-primary-tint ring-2 ring-primary",
                      )}
                    >
                      <span className="text-[10px] font-semibold uppercase opacity-75">{format.date(day.date, "weekdayShort")}</span>
                      <span className="text-[15px] font-bold leading-5">{format.number(Number(day.date.slice(8)))}</span>
                      <span className="max-w-full truncate px-0.5 text-[10px] font-medium">{held ? held.guestName.split(" ")[0] : day.state === "blocked" ? t("admin.calendar.blockedShort") : format.number(day.price)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ))}
        </div>
      </div>
      {canManage ? <p className="text-caption text-ink-subtle">{t("admin.calendar.tapHelp")}</p> : null}

      <section className="grid gap-2">
        <h2 className="text-small font-semibold text-ink">{t("admin.calendar.staysInPeriod")}</h2>
        {mobileStays.map((item) => (
          <button key={item.reservationId} type="button" onClick={() => setStay({ stay: item, row: mobileRow })} className={cn("flex items-center gap-3 rounded-tile border border-l-[3px] border-border bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-subtle", item.status === "pending" ? "border-l-warning" : "border-l-teal")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-small font-semibold text-ink">{item.guestName}</span>
              <span className="block text-caption text-ink-secondary">{format.date(item.checkIn, "dayMonth")} → {format.date(item.checkOut, "dayMonth")} · {item.code}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          </button>
        ))}
        {mobileStays.length === 0 ? <p className="text-caption text-ink-subtle">{t("admin.calendar.noStays")}</p> : null}
      </section>
    </div>
  ) : (
    <p className="p-8 text-center text-small text-ink-subtle desktop:hidden">{t("admin.calendar.empty")}</p>
  );

  // ------------------------------------------------------------- selection bar

  const selectionBar =
    row && selected.length > 0 ? (
      <section aria-label={t("admin.calendar.selection")} className="fixed inset-x-0 bottom-0 z-40 grid max-h-[70dvh] gap-3 overflow-y-auto rounded-t-sheet border-t border-border bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-modal desktop:absolute desktop:inset-x-4 desktop:bottom-4 desktop:rounded-card desktop:border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-small font-semibold text-ink">
            {t("admin.calendar.selected", { count: format.number(selected.length), title: row.title })}
            <span className="ml-2 font-normal text-ink-secondary">{selected.length > 1 ? `${format.date(selected[0]!, "dayMonth")} → ${format.date(selected[selected.length - 1]!, "dayMonth")}` : format.date(selected[0]!, "dayMonth")}</span>
          </p>
          <Button variant="ghost" size="sm" onClick={clear}>{t("admin.calendar.clear")}</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Input label={t("admin.calendar.reason")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} helper={t("admin.actions.reasonHelp")} />
          <Input
            label={t("admin.calendar.newPrice")}
            type="number"
            min={1}
            inputMode="numeric"
            value={price}
            onChange={(event) => {
              setPrice(event.target.value);
              setConfirmPrice(false);
            }}
          />
        </div>
        {alreadyBlocked > 0 && notBlocked > 0 ? <p className="flex items-start gap-1.5 text-caption text-ink-secondary"><AlertTriangle className="mt-px size-3.5 shrink-0 text-warning" aria-hidden="true" />{t("admin.calendar.warnMixed", { blocked: format.number(alreadyBlocked), open: format.number(notBlocked) })}</p> : null}
        {confirmPrice ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 rounded-tile border border-warning/40 bg-warning-tint px-3 py-2 text-small text-ink">
            <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />
            <span className="min-w-0 flex-1">{t("admin.calendar.warnCustomPrice", { count: format.number(customPriced) })}</span>
            <Button size="sm" variant="ghost" onClick={() => setConfirmPrice(false)}>{t("admin.calendar.cancel")}</Button>
            <Button size="sm" loading={pending} onClick={() => run(() => setCalendarPriceAction(row.listingId, selected, priceValue, reason), t("admin.calendar.priceDone"))}>{t("admin.calendar.confirmReplace")}</Button>
          </div>
        ) : null}
        {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" loading={pending} disabled={!reasonOk || notBlocked === 0} onClick={() => run(() => setAvailabilityAction(row.listingId, selected, true, reason), t("admin.calendar.blockedDone"))}>{t("admin.calendar.block")}</Button>
          <Button size="sm" variant="secondary" loading={pending} disabled={!reasonOk || alreadyBlocked === 0} onClick={() => run(() => setAvailabilityAction(row.listingId, selected, false, reason), t("admin.calendar.openedDone"))}>{t("admin.calendar.unblock")}</Button>
          <Button
            size="sm"
            loading={pending && !confirmPrice}
            disabled={!reasonOk || !priceOk || confirmPrice}
            onClick={() => (customPriced > 0 ? setConfirmPrice(true) : run(() => setCalendarPriceAction(row.listingId, selected, priceValue, reason), t("admin.calendar.priceDone")))}
          >
            {t("admin.calendar.setPrice")}
          </Button>
          <Button size="sm" variant="ghost" loading={pending} disabled={!reasonOk || customPriced === 0} onClick={() => run(() => setCalendarPriceAction(row.listingId, selected, null, reason), t("admin.calendar.priceDone"))}>{t("admin.calendar.resetPrice")}</Button>
        </div>
      </section>
    ) : null;

  // ------------------------------------------------------------- stay details

  const stayNights = stay ? differenceInDays(stay.stay.checkOut, stay.stay.checkIn) : 0;
  const staySheet = (
    <SideSheet
      open={stay !== null}
      onClose={() => setStay(null)}
      title={t("admin.calendar.stayDetails")}
      closeLabel={t("admin.calendar.close")}
      footer={
        stay ? (
          <>
            <Link href={`/admin/reservations/${stay.stay.reservationId}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-control bg-primary px-4 text-small font-semibold text-white transition-colors hover:bg-primary-strong">
              {t("admin.calendar.openReservation")}<ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
            <Link href={`/admin/listings/${stay.row.listingId}`} className="inline-flex h-10 items-center justify-center rounded-control border border-border px-4 text-small font-semibold text-ink transition-colors hover:bg-surface-subtle">{t("admin.calendar.viewListing")}</Link>
          </>
        ) : null
      }
    >
      {stay ? (
        <div className="grid gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-body font-semibold text-ink"><Users className="size-4 text-ink-subtle" aria-hidden="true" />{stay.stay.guestName}</p>
              <p className="mt-0.5 flex items-center gap-0.5 text-caption text-ink-secondary"><Hash className="size-3" aria-hidden="true" />{stay.stay.code}</p>
            </div>
            <span className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-caption font-semibold", stay.stay.status === "pending" ? "bg-warning-tint text-warning" : "bg-teal-tint text-teal-strong")}>{t(`admin.status.${stay.stay.status}`)}</span>
          </div>
          <div className="rounded-tile border border-border bg-surface-subtle/60 p-3">
            <p className="truncate text-small font-semibold text-ink">{stay.row.title}</p>
            <p className="truncate text-caption text-ink-secondary">{stay.row.hostName} · {stay.row.location}</p>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-tile border border-border p-3"><dt className="text-caption text-ink-secondary">{t("admin.calendar.checkIn")}</dt><dd className="mt-0.5 text-small font-semibold text-ink">{format.date(stay.stay.checkIn, "long")}</dd></div>
            <div className="rounded-tile border border-border p-3"><dt className="text-caption text-ink-secondary">{t("admin.calendar.checkOut")}</dt><dd className="mt-0.5 text-small font-semibold text-ink">{format.date(stay.stay.checkOut, "long")}</dd></div>
            <div className="col-span-2 rounded-tile border border-border p-3"><dt className="text-caption text-ink-secondary">{t("admin.calendar.duration")}</dt><dd className="mt-0.5 text-small font-semibold text-ink">{t("admin.calendar.nights", { count: format.number(stayNights) })}</dd></div>
          </dl>
          <p className="text-caption text-ink-subtle">{t("admin.calendar.bookedLockedHelp")}</p>
        </div>
      ) : null}
    </SideSheet>
  );

  return (
    <div className="grid gap-3">
      <section className={cn("relative flex flex-col overflow-hidden rounded-card border border-border/80 bg-surface shadow-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]", compact ? "desktop:h-[min(70dvh,720px)]" : "desktop:h-[calc(100dvh-136px)] desktop:min-h-[520px]")}>
        {toolbar}
        {dateBar}
        {table}
        {mobile}
        {selectionBar}
      </section>
      {canManage ? <p className="hidden text-caption text-ink-subtle desktop:block">{t("admin.calendar.selectHelp")}</p> : null}
      {staySheet}
    </div>
  );
}

function SearchInput({ name, icon, defaultValue, placeholder, inputMode, className }: { name: string; icon: ReactNode; defaultValue: string; placeholder: string; inputMode?: "tel"; className?: string }) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{placeholder}</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle">{icon}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={80}
        className="h-9 w-full rounded-control border border-border bg-surface pl-9 pr-3 text-small text-ink outline-none transition-colors placeholder:text-ink-subtle hover:border-border-strong focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06]"
      />
    </label>
  );
}
