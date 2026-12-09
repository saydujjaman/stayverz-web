import type { MessageTree } from "./translate";

/**
 * Checks a translation dictionary against the English key structure. Used for
 * the backend dictionaries the app loads, by `npm run i18n:check`, and as the
 * reference for the backend's upload validation (docs/I18N_ARCHITECTURE.md).
 * No imports beyond types, so the check script can run it with plain Node.
 */

export interface DictionaryIssue {
  key: string;
  problem: "not_text" | "placeholders";
  /** For placeholder problems: the names English uses. */
  expected?: string[];
  /** For placeholder problems: the names the translation uses. */
  found?: string[];
}

export interface DictionaryReport {
  /** True when nothing would be rejected (missing keys are allowed: English fills them). */
  valid: boolean;
  totalKeys: number;
  translatedKeys: number;
  /** English keys with no translation: they fall back to English. */
  missingKeys: string[];
  /** Keys English does not have: reported, never applied. */
  unknownKeys: string[];
  /** Values that are not text, or whose {placeholders} differ from English: rejected. */
  issues: DictionaryIssue[];
  /** Keys that already have a different translation. Applied only with `overwrite`. */
  conflicts: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The placeholder names in a text: "Hi {name}" → ["name"]. Sorted and unique. */
export function placeholdersOf(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(/\{(\w+)\}/g), (match) => match[1] ?? ""))].sort();
}

export function samePlaceholders(reference: string, translation: string): boolean {
  return placeholdersOf(reference).join(",") === placeholdersOf(translation).join(",");
}

/** Every dotted leaf key with its value. */
function leaves(tree: unknown, prefix = ""): Map<string, unknown> {
  const result = new Map<string, unknown>();
  if (!isRecord(tree)) return result;
  for (const [key, value] of Object.entries(tree)) {
    const path = `${prefix}${key}`;
    if (isRecord(value)) for (const [leaf, text] of leaves(value, `${path}.`)) result.set(leaf, text);
    else result.set(path, value);
  }
  return result;
}

export function validateDictionary(
  reference: MessageTree,
  candidate: unknown,
  options: { existing?: MessageTree; overwrite?: boolean } = {},
): DictionaryReport {
  const english = leaves(reference);
  const given = leaves(candidate);
  const existing = options.existing ? leaves(options.existing) : new Map<string, unknown>();
  const missingKeys: string[] = [];
  const unknownKeys: string[] = [];
  const issues: DictionaryIssue[] = [];
  const conflicts: string[] = [];
  let translatedKeys = 0;

  for (const [key, source] of english) {
    const value = given.get(key);
    if (value === undefined || value === "") {
      missingKeys.push(key);
      continue;
    }
    if (typeof value !== "string") {
      issues.push({ key, problem: "not_text" });
      continue;
    }
    if (typeof source === "string" && !samePlaceholders(source, value)) {
      issues.push({ key, problem: "placeholders", expected: placeholdersOf(source), found: placeholdersOf(value) });
      continue;
    }
    const current = existing.get(key);
    if (typeof current === "string" && current !== value) conflicts.push(key);
    translatedKeys += 1;
  }
  for (const key of given.keys()) if (!english.has(key)) unknownKeys.push(key);

  return {
    valid: issues.length === 0 && unknownKeys.length === 0 && (options.overwrite === true || conflicts.length === 0),
    totalKeys: english.size,
    translatedKeys,
    missingKeys,
    unknownKeys,
    issues,
    conflicts,
  };
}
