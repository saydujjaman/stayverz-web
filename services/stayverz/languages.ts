import "server-only";

/*
 * File: services/stayverz/languages.ts — languages and their texts on the Stayverz API (web Sprint 11).
 *
 * Why: the console's Languages page (Settings → Languages) moves from sample data to the real API. Translators see
 * each language's progress against English, work through one language's texts by section and state (missing,
 * translated, placeholder problems), fix texts one at a time, and staff with the right permission add, switch on or
 * off, reorder, make default or remove a language.
 *
 * API endpoints used:
 *   GET    /v1/admin/i18n-desk/languages                every language with progress, problems, last change
 *   GET    /v1/admin/i18n-desk/:lang/texts              texts next to English: q, namespace, state, page; counts
 *   PUT    /v1/admin/i18n/:lang                         { namespace, texts: { key: text } } — save texts
 *   DELETE /v1/admin/i18n/:lang/:namespace/:key         remove one text (English shows instead)
 *   POST   /v1/admin/languages                          add a language
 *   PATCH  /v1/admin/languages/:code                    name, native name, direction, on / off, order, default
 *   DELETE /v1/admin/languages/:code                    remove a language (not English)
 */
import { apiRequest } from "@/lib/api/client";
import type { ListQuery, Page } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull } from "./parse";

const enc = encodeURIComponent;
type Person = { id: string; displayName: string | null } | null;
const person = (value: unknown): Person => (value && obj(value).id ? { id: str(obj(value).id), displayName: strOrNull(obj(value).displayName) } : null);

export interface LanguageRow {
  code: string;
  name: string;
  nativeName: string;
  direction: string;
  active: boolean;
  isDefault: boolean;
  /** English: every other language is measured against it */
  isBase: boolean;
  sort: number;
  translated: number;
  missing: number;
  /** texts English no longer has */
  extra: number;
  /** translations without a placeholder the English text has */
  problems: number;
  percent: number;
  lastChangedAt: string | null;
  lastChangedBy: Person;
}

export async function languagesDesk(): Promise<{ base: string; totalKeys: number; items: LanguageRow[] }> {
  const body = obj(await apiRequest("/v1/admin/i18n-desk/languages"));
  return {
    base: str(body.base, "en"),
    totalKeys: num(body.totalKeys),
    items: list(body.items).map((row) => {
      const l = obj(row);
      return {
        code: str(l.code), name: str(l.name), nativeName: str(l.nativeName), direction: str(l.direction, "ltr"), active: bool(l.active), isDefault: bool(l.isDefault),
        isBase: bool(l.isBase), sort: num(l.sort), translated: num(l.translated), missing: num(l.missing), extra: num(l.extra), problems: num(l.problems), percent: num(l.percent),
        lastChangedAt: strOrNull(l.lastChangedAt), lastChangedBy: person(l.lastChangedBy),
      };
    }),
  };
}

export interface TextRow {
  namespace: string;
  key: string;
  /** the English text (null when only this language has the key) */
  base: string | null;
  value: string | null;
  missing: boolean;
  /** placeholders of the English text this translation lacks, e.g. {name} */
  problems: string[];
  updatedAt: string | null;
  updatedBy: Person;
}

export interface TextsQuery extends ListQuery {
  namespace?: string;
  /** all | missing | translated | problems */
  state?: string;
}

export interface TextsPage extends Page<TextRow> {
  language: { code: string; name: string; nativeName: string; direction: string; isBase: boolean };
  counts: Record<string, number>;
  namespaces: { namespace: string; total: number; missing: number }[];
}

export async function languageTexts(lang: string, query: TextsQuery): Promise<TextsPage> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.q) q.q = query.q;
  if (query.namespace) q.namespace = query.namespace;
  if (query.state) q.state = query.state;
  const body = obj(await apiRequest(`/v1/admin/i18n-desk/${enc(lang)}/texts`, { query: q }));
  const l = obj(body.language);
  return {
    language: { code: str(l.code), name: str(l.name), nativeName: str(l.nativeName), direction: str(l.direction, "ltr"), isBase: bool(l.isBase) },
    items: list(body.items).map((row) => {
      const r = obj(row);
      return {
        namespace: str(r.namespace), key: str(r.key), base: strOrNull(r.base), value: strOrNull(r.value), missing: bool(r.missing),
        problems: list(r.problems).map((p) => str(p)), updatedAt: strOrNull(r.updatedAt), updatedBy: person(r.updatedBy),
      };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
    counts: Object.fromEntries(Object.entries(obj(body.counts)).map(([k, v]) => [k, num(v)])),
    namespaces: list(body.namespaces).map((row) => ({ namespace: str(obj(row).namespace), total: num(obj(row).total), missing: num(obj(row).missing) })),
  };
}

/** Saves texts of one namespace in one language. */
export async function saveTexts(lang: string, namespace: string, texts: Record<string, string>): Promise<void> {
  await apiRequest(`/v1/admin/i18n/${enc(lang)}`, { method: "PUT", body: { namespace, texts } });
}

/** Removes one text: the app shows the English text again. */
export async function removeText(lang: string, namespace: string, key: string): Promise<void> {
  await apiRequest(`/v1/admin/i18n/${enc(lang)}/${enc(namespace)}/${enc(key)}`, { method: "DELETE" });
}

export interface LanguageInput {
  code?: string;
  name?: string;
  nativeName?: string;
  direction?: "ltr" | "rtl";
  active?: boolean;
  isDefault?: boolean;
  sort?: number;
}

export async function addLanguage(input: LanguageInput): Promise<void> {
  await apiRequest("/v1/admin/languages", { method: "POST", body: input });
}

export async function updateLanguage(code: string, input: LanguageInput): Promise<void> {
  await apiRequest(`/v1/admin/languages/${enc(code)}`, { method: "PATCH", body: input });
}

export async function removeLanguage(code: string): Promise<void> {
  await apiRequest(`/v1/admin/languages/${enc(code)}`, { method: "DELETE" });
}
