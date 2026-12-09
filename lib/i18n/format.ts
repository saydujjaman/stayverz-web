import type { LanguageInfo } from "@/i18n/config";
import { formatIsoDate, formatIsoMonth, type DateFormat, type IsoDate, type IsoMonth } from "@/lib/dates/iso-date";
import { formatAmount, formatBdt } from "@/lib/format/money";

/** Dates, numbers and BDT amounts in one language, via Intl. */
export interface Formatter {
  date(date: IsoDate, format?: DateFormat): string;
  month(month: IsoMonth, format?: "monthYear" | "monthShort"): string;
  number(value: number): string;
  money(amount: number): string;
  /** A rate such as 0.03, as "3%". */
  percent(rate: number): string;
}

export function createFormatter(language: LanguageInfo): Formatter {
  return {
    date: (date, format) => formatIsoDate(date, format, language.dateLocale),
    month: (month, format) => formatIsoMonth(month, format, language.dateLocale),
    number: (value) => formatAmount(value, language.numberLocale),
    money: (amount) => formatBdt(amount, language.numberLocale),
    percent: (rate) => new Intl.NumberFormat(language.numberLocale, { style: "percent", maximumFractionDigits: 1 }).format(rate),
  };
}
