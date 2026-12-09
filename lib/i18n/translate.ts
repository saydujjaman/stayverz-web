import type en from "@/messages/en.json";
import { samePlaceholders } from "./validate";

/** The English dictionary's shape: every key exists in English. */
export type Messages = typeof en;

type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** A dotted key such as "nav.today". Typed, so a missing English key fails type checks. */
export type MessageKey = Leaves<Messages>;

export type MessageValues = Record<string, string | number>;

export type Translate = (key: MessageKey, values?: MessageValues) => string;

/** A dictionary tree as it comes from JSON or the backend: unknown until checked. */
export type MessageTree = { [key: string]: string | MessageTree };

function isTree(value: unknown): value is MessageTree {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function lookUp(tree: MessageTree, key: string): string | null {
  let node: string | MessageTree | undefined = tree;
  for (const part of key.split(".")) {
    if (!isTree(node)) return null;
    node = node[part];
  }
  return typeof node === "string" ? node : null;
}

function interpolate(text: string, values: MessageValues | undefined): string {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/**
 * Keeps only string leaves whose keys exist in the English dictionary and
 * whose {placeholders} match, so a backend dictionary can override texts but
 * never add keys or break structure; anything else keeps the base text.
 */
export function overlay(base: MessageTree, override: unknown): MessageTree {
  if (!isTree(override)) return base;
  const result: MessageTree = {};
  for (const [key, value] of Object.entries(base)) {
    const next = override[key];
    if (typeof value === "string") result[key] = typeof next === "string" && next.trim() !== "" && samePlaceholders(value, next) ? next : value;
    else result[key] = overlay(value, next);
  }
  return result;
}

/**
 * Translates with English as the fallback: the merged dictionary always has
 * every English key, so a raw key is never shown.
 */
export function createTranslator(messages: MessageTree, fallback: MessageTree): Translate {
  return (key, values) => interpolate(lookUp(messages, key) ?? lookUp(fallback, key) ?? "", values);
}

