/*
 * File: features/admin/setting-values.ts — turning API setting values into words and form values, and back
 * (web Sprint 7).
 *
 * Why: the API stores settings in exact units — money in paisa, rates in basis points (100 = 1%), weekdays as
 * numbers 0–6 (0 = Sunday). People read and type taka, percent and day names. This module is the one place that
 * converts, so the list, the setting page and the save action always agree.
 *
 * What it does:
 *   - toInput(type, value)            API value → the text a form field starts with
 *   - fromInput(type, text, limits)   form text → API value, or which rule it breaks (a message key + values)
 *   - unitOf(key)                     hours / days / minutes … from the key's ending, shown next to numbers
 * Shown words come from the screen (it has the translator); this file has no React and no server-only code.
 */
import type { SettingType } from "@/services/stayverz/settings";

export interface SettingLimits {
  min?: number;
  max?: number;
  maxLength?: number;
  options?: string[];
}

/** API value → form text (percent and taka for people; JSON pretty-printed). */
export function toInput(type: SettingType, value: unknown): string {
  if (value === null || value === undefined) return "";
  switch (type) {
    case "boolean":
      return value === true ? "true" : "false";
    case "percent_bp":
      return typeof value === "number" ? String(value / 100) : "";
    case "money_paisa":
      return typeof value === "number" ? String(value / 100) : "";
    case "weekdays":
      return Array.isArray(value) ? value.join(",") : "";
    case "json":
      return JSON.stringify(value, null, 2);
    default:
      return String(value);
  }
}

export type ParseResult = { ok: true; value: unknown } | { ok: false; problem: "number" | "whole" | "min" | "max" | "length" | "option" | "json" | "boolean"; limit?: number | string };

/** Form text → API value, checking the same limits as the API (the API checks again). */
export function fromInput(type: SettingType, raw: string, limits: SettingLimits): ParseResult {
  const text = raw.trim();
  // limits are in the API's units; for percent and money the person typed percent / taka
  const range = (apiValue: number, shown: (n: number) => number): ParseResult => {
    if (limits.min !== undefined && apiValue < limits.min) return { ok: false, problem: "min", limit: shown(limits.min) };
    if (limits.max !== undefined && apiValue > limits.max) return { ok: false, problem: "max", limit: shown(limits.max) };
    return { ok: true, value: apiValue };
  };
  switch (type) {
    case "boolean":
      return text === "true" ? { ok: true, value: true } : text === "false" ? { ok: true, value: false } : { ok: false, problem: "boolean" };
    case "integer": {
      const n = Number(text);
      if (text === "" || !Number.isFinite(n)) return { ok: false, problem: "number" };
      if (!Number.isInteger(n)) return { ok: false, problem: "whole" };
      return range(n, (x) => x);
    }
    case "number": {
      const n = Number(text);
      if (text === "" || !Number.isFinite(n)) return { ok: false, problem: "number" };
      return range(n, (x) => x);
    }
    case "percent_bp": {
      const n = Number(text);
      if (text === "" || !Number.isFinite(n)) return { ok: false, problem: "number" };
      // 12.5 % → 1250 basis points; the API keeps whole basis points
      return range(Math.round(n * 100), (x) => x / 100);
    }
    case "money_paisa": {
      const n = Number(text);
      if (text === "" || !Number.isFinite(n)) return { ok: false, problem: "number" };
      return range(Math.round(n * 100), (x) => x / 100);
    }
    case "enum":
      return (limits.options ?? []).includes(text) ? { ok: true, value: text } : { ok: false, problem: "option" };
    case "weekdays": {
      const days = text ? text.split(",").map((d) => Number(d.trim())) : [];
      return days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ? { ok: true, value: [...new Set(days)].sort((a, b) => a - b) } : { ok: false, problem: "option" };
    }
    case "json":
      try {
        return { ok: true, value: JSON.parse(text) };
      } catch {
        return { ok: false, problem: "json" };
      }
    default:
      return limits.maxLength !== undefined && text.length > limits.maxLength ? { ok: false, problem: "length", limit: limits.maxLength } : { ok: true, value: raw };
  }
}

/** The unit an integer setting is counted in, from its key ("booking.hold_hours" → hours). */
export function unitOf(key: string): "hours" | "days" | "minutes" | "seconds" | "months" | null {
  const m = /_(hours|days|minutes|seconds|months)$/.exec(key) ?? /_(hour|day|minute|second|month)s?_/.exec(key);
  if (!m) return null;
  const unit = m[1]!.replace(/s?$/, "s");
  return ["hours", "days", "minutes", "seconds", "months"].includes(unit) ? (unit as "hours" | "days" | "minutes" | "seconds" | "months") : null;
}

/**
 * Setting keys have dots ("payout.min_amount_paisa"), and paths with a dot skip the app's proxy (it treats them as
 * files), so the setting page's URL uses "~" instead: /admin/settings/payout~min_amount_paisa.
 */
export const settingSlug = (key: string) => key.replace(/\./g, "~");
export const keyFromSlug = (slug: string) => decodeURIComponent(slug).replace(/~/g, ".");
