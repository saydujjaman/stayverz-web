declare const isoDateBrand: unique symbol;

/** A calendar business date in `YYYY-MM-DD` form, independent of any timezone. */
export type IsoDate = string & { readonly [isoDateBrand]: true };

/** A calendar month in `YYYY-MM` form. */
export type IsoMonth = string & { readonly [isoDateBrand]: "month" };

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isIsoDate(value: string): value is IsoDate {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function isIsoMonth(value: string): value is IsoMonth {
  const match = ISO_MONTH_PATTERN.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function toIsoDate(value: string): IsoDate {
  if (!isIsoDate(value)) {
    throw new RangeError(`Invalid business date: ${value}`);
  }
  return value;
}

export function toIsoMonth(value: string): IsoMonth {
  if (!isIsoMonth(value)) {
    throw new RangeError(`Invalid business month: ${value}`);
  }
  return value;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parts(date: IsoDate): DateParts {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

function fromParts({ year, month, day }: DateParts): IsoDate {
  return toIsoDate(`${pad(year, 4)}-${pad(month)}-${pad(day)}`);
}

function toEpochDay(date: IsoDate): number {
  const { year, month, day } = parts(date);
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

function fromEpochDay(epochDay: number): IsoDate {
  const date = new Date(epochDay * MS_PER_DAY);
  return fromParts({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

export function addDays(date: IsoDate, amount: number): IsoDate {
  return fromEpochDay(toEpochDay(date) + amount);
}

/** Number of days from `from` to `to`; positive when `to` is later. */
export function differenceInDays(to: IsoDate, from: IsoDate): number {
  return toEpochDay(to) - toEpochDay(from);
}

export function minIsoDate(a: IsoDate, b: IsoDate): IsoDate {
  return a <= b ? a : b;
}

export function maxIsoDate(a: IsoDate, b: IsoDate): IsoDate {
  return a >= b ? a : b;
}

const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Normalises any integer to a weekday, where 0 is Sunday. */
export function toWeekday(value: number): Weekday {
  return WEEKDAYS[((value % 7) + 7) % 7];
}

export function weekdayOf(date: IsoDate): Weekday {
  return toWeekday(toEpochDay(date) + 4);
}

export function dayOfMonth(date: IsoDate): number {
  return parts(date).day;
}

export function monthOf(date: IsoDate): IsoMonth {
  return toIsoMonth(date.slice(0, 7));
}

export function firstDayOfMonth(month: IsoMonth): IsoDate {
  return toIsoDate(`${month}-01`);
}

export function lastDayOfMonth(month: IsoMonth): IsoDate {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return fromParts({ year, month: monthNumber, day: daysInMonth(year, monthNumber) });
}

export function addMonths(month: IsoMonth, amount: number): IsoMonth {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)) - 1 + amount;
  const normalizedYear = year + Math.floor(monthIndex / 12);
  const normalizedMonth = ((monthIndex % 12) + 12) % 12;
  return toIsoMonth(`${pad(normalizedYear, 4)}-${pad(normalizedMonth + 1)}`);
}

/** Every date from `start` to `end`, both inclusive. */
export function eachDate(start: IsoDate, end: IsoDate): IsoDate[] {
  const length = differenceInDays(end, start) + 1;
  if (length <= 0) return [];
  return Array.from({ length }, (_, index) => addDays(start, index));
}

function asUtcDate(date: IsoDate): Date {
  const { year, month, day } = parts(date);
  return new Date(Date.UTC(year, month - 1, day));
}

const dateFormatOptions = {
  dayMonth: { day: "numeric", month: "short", timeZone: "UTC" },
  weekdayDayMonth: { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
  dayMonthYear: { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  monthYear: { month: "long", year: "numeric", timeZone: "UTC" },
  monthShort: { month: "short", timeZone: "UTC" },
  weekdayShort: { weekday: "short", timeZone: "UTC" },
  weekdayLong: { weekday: "long", timeZone: "UTC" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateFormat = keyof typeof dateFormatOptions;

/** English (UK order: 5 Jan 2026) unless a language's date locale is given. */
export const DEFAULT_DATE_LOCALE = "en-GB";

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(format: DateFormat, locale: string): Intl.DateTimeFormat {
  const key = `${locale}|${format}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, dateFormatOptions[format]);
    dateFormatters.set(key, formatter);
  }
  return formatter;
}

export function formatIsoDate(date: IsoDate, format: DateFormat = "dayMonth", locale: string = DEFAULT_DATE_LOCALE): string {
  return dateFormatter(format, locale).format(asUtcDate(date));
}

export function formatIsoMonth(month: IsoMonth, format: "monthYear" | "monthShort" = "monthYear", locale: string = DEFAULT_DATE_LOCALE): string {
  return dateFormatter(format, locale).format(asUtcDate(firstDayOfMonth(month)));
}

