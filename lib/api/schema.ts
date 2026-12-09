import { isIsoDate, isIsoMonth, type IsoDate, type IsoMonth } from "@/lib/dates/iso-date";
import { ApiError } from "./errors";

/** A runtime type guard used to validate API responses at the boundary. */
export type Validator<T> = (value: unknown) => value is T;

type Shape = Record<string, Validator<unknown>>;

type Infer<V> = V extends Validator<infer T> ? T : never;

type FromShape<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const string: Validator<string> = (value): value is string => typeof value === "string";

export const number: Validator<number> = (value): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const boolean: Validator<boolean> = (value): value is boolean => typeof value === "boolean";

export const isoDate: Validator<IsoDate> = (value): value is IsoDate =>
  typeof value === "string" && isIsoDate(value);

export const isoMonth: Validator<IsoMonth> = (value): value is IsoMonth =>
  typeof value === "string" && isIsoMonth(value);

export function literal<const T extends string>(...options: readonly T[]): Validator<T> {
  return (value): value is T => typeof value === "string" && options.some((option) => option === value);
}

export function nullable<T>(validator: Validator<T>): Validator<T | null> {
  return (value): value is T | null => value === null || validator(value);
}

export function arrayOf<T>(validator: Validator<T>): Validator<T[]> {
  return (value): value is T[] => Array.isArray(value) && value.every((item) => validator(item));
}

export function object<S extends Shape>(shape: S): Validator<FromShape<S>> {
  return (value): value is FromShape<S> =>
    isRecord(value) && Object.entries(shape).every(([key, validator]) => validator(value[key]));
}

export function recordOf<T>(validator: Validator<T>): Validator<Record<string, T>> {
  return (value): value is Record<string, T> => isRecord(value) && Object.values(value).every((item) => validator(item));
}

/** Accepts any value; the caller checks it (used for dictionaries, which are filtered against English). */
export const unknownValue: Validator<unknown> = (value): value is unknown => value !== undefined;

export function union<A, B>(first: Validator<A>, second: Validator<B>): Validator<A | B> {
  return (value): value is A | B => first(value) || second(value);
}

/** Narrows an API payload, failing loudly if the backend contract drifted. */
export function parse<T>(validator: Validator<T>, value: unknown): T {
  if (!validator(value)) {
    throw new ApiError("server", "", 502);
  }
  return value;
}
