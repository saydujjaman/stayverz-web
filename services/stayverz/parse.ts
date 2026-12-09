/*
 * File: services/stayverz/parse.ts — small readers for Stayverz API answers.
 *
 * Why: apiRequest returns `unknown`. These helpers read one field at a time with a safe default, so a missing
 * or renamed field shows as 0 / "" on screen instead of crashing the page, and money is converted in one place.
 */

export type Json = Record<string, unknown>;

/** The value as an object, or an empty one. */
export function obj(value: unknown): Json {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

/** The value as an array, or an empty one. */
export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function strOrNull(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function bool(value: unknown): boolean {
  return value === true;
}

/**
 * Paisa (the API's money unit, whole numbers) → taka (what the console's formatters expect).
 * 12_345 paisa → 123.45 taka.
 */
export function taka(paisa: unknown): number {
  return Math.round(num(paisa)) / 100;
}
