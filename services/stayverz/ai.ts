import "server-only";

/*
 * File: services/stayverz/ai.ts — Stayverz's own AI assistants on the Stayverz API (web Sprint 13).
 *
 * Why: the console's AI assistants page (/admin/ai) sets up the three assistants Stayverz runs:
 *   stayverz  answers guests and visitors in the Stayverz inbox (SMS, WhatsApp, Messenger, web chat)
 *   staff     helps Stayverz employees with procedures and policies
 *   help      the help-centre assistant for hosts
 * Staff see each one's state (switched on, AI provider ready, how much it knows, how far its documents are
 * trained, usage), manage its intents (fixed answers to recognised questions), FAQs and documents (typed or
 * uploaded files), approve example conversations (stayverz), and try it before switching it on.
 *
 * API endpoints used (prefix: stayverz → /v1/admin/ai, staff → /v1/admin/ai/staff, help → /v1/admin/ai/help):
 *   GET    /v1/admin/ai-desk                               the three side by side
 *   GET    /v1/admin/ai-desk/:assistant                    one: switches, counts, training, usage, vector store
 *   GET    /v1/admin/ai-desk/:assistant/documents          documents with training state
 *   POST   /v1/admin/ai-desk/:assistant/documents/upload   files to learn from (multipart)
 *   POST   /v1/admin/ai-desk/:assistant/try                { text, history } what it would answer
 *   GET|POST           {prefix}/intents     PATCH|DELETE {prefix}/intents/:id
 *   GET|POST           {prefix}/faqs        PATCH|DELETE {prefix}/faqs/:id
 *   POST               {prefix}/documents   { title, text }      DELETE {prefix}/documents/:id
 *   GET    /v1/admin/ai/examples?scope=stayverz&status=   POST /v1/admin/ai/examples { question, answer }
 *   POST   /v1/admin/ai/examples/:id/approve|reject       DELETE /v1/admin/ai/examples/:id
 */
import { apiRequest } from "@/lib/api/client";
import type { Page } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull } from "./parse";

export const ASSISTANTS = ["stayverz", "staff", "help"] as const;
export type AssistantKey = (typeof ASSISTANTS)[number];
export const isAssistant = (value: string): value is AssistantKey => (ASSISTANTS as readonly string[]).includes(value);

const enc = encodeURIComponent;
/** The older routes for intents, FAQs and documents of each assistant. */
const PREFIX: Record<AssistantKey, string> = { stayverz: "/v1/admin/ai", staff: "/v1/admin/ai/staff", help: "/v1/admin/ai/help" };

// ───────────────────────── overview ─────────────────────────

export interface AssistantSummary {
  key: AssistantKey;
  enabled: boolean;
  switches: { ai: { key: string; on: boolean }; assistant: { key: string; on: boolean } };
  intents: { total: number; active: number };
  faqs: { total: number; active: number };
  documents: { total: number; failed: number; chunks: number; embedded: number; trained: boolean };
  examplesPending: number;
}

export interface AssistantDetail extends AssistantSummary {
  providerConfigured: boolean;
  providers: string[];
  usage: { from: string; to: string; calls: number; failed: number; inputTokens: number; outputTokens: number };
  vectorStore: { enabled: boolean; search: string; model: string | null; advice: string[]; pdf: boolean; docx: boolean };
}

function summary(value: unknown): AssistantSummary {
  const s = obj(value);
  const sw = obj(s.switches);
  const sideOf = (v: unknown) => ({ key: str(obj(v).key), on: bool(obj(v).on) });
  const d = obj(s.documents);
  return {
    key: (isAssistant(str(s.key)) ? str(s.key) : "stayverz") as AssistantKey,
    enabled: bool(s.enabled),
    switches: { ai: sideOf(sw.ai), assistant: sideOf(sw.assistant) },
    intents: { total: num(obj(s.intents).total), active: num(obj(s.intents).active) },
    faqs: { total: num(obj(s.faqs).total), active: num(obj(s.faqs).active) },
    documents: { total: num(d.total), failed: num(d.failed), chunks: num(d.chunks), embedded: num(d.embedded), trained: bool(d.trained) },
    examplesPending: num(s.examplesPending),
  };
}

export async function aiOverview(): Promise<{ providerConfigured: boolean; providers: string[]; items: AssistantSummary[] }> {
  const body = obj(await apiRequest("/v1/admin/ai-desk"));
  return { providerConfigured: bool(body.providerConfigured), providers: list(body.providers).map((p) => str(p)), items: list(body.items).map(summary) };
}

export async function aiAssistant(key: AssistantKey): Promise<AssistantDetail> {
  const body = obj(await apiRequest(`/v1/admin/ai-desk/${key}`));
  const u = obj(body.usage);
  const v = obj(body.vectorStore);
  const packages = obj(v.packages);
  return {
    ...summary(body),
    providerConfigured: bool(body.providerConfigured),
    providers: list(body.providers).map((p) => str(p)),
    usage: { from: str(u.from), to: str(u.to), calls: num(u.calls), failed: num(u.failed), inputTokens: num(u.inputTokens), outputTokens: num(u.outputTokens) },
    vectorStore: { enabled: bool(v.enabled), search: str(v.search), model: strOrNull(v.model), advice: list(v.advice).map((a) => (typeof a === "string" ? a : str(obj(a).message ?? obj(a).text))), pdf: bool(packages.pdf), docx: bool(packages.docx) },
  };
}

// ───────────────────────── intents and FAQs ─────────────────────────

export interface IntentRow {
  id: string;
  code: string;
  name: string;
  examples: string[];
  response: string;
  responseBn: string | null;
  /** reply | handover (answer, then ask a person to take over) */
  action: string;
  active: boolean;
  sort: number;
}

export async function aiIntents(key: AssistantKey): Promise<IntentRow[]> {
  return list(await apiRequest(`${PREFIX[key]}/intents`)).map((row) => {
    const i = obj(row);
    return {
      id: str(i.id), code: str(i.code), name: str(i.name), examples: list(i.examples).map((e) => str(e)), response: str(i.response),
      responseBn: strOrNull(i.responseBn), action: str(i.action, "reply"), active: bool(i.active), sort: num(i.sort),
    };
  });
}

export interface IntentInput {
  code: string;
  name: string;
  examples: string[];
  response: string;
  responseBn?: string;
  action: "reply" | "handover";
  active: boolean;
}

export async function saveAiIntent(key: AssistantKey, input: IntentInput, id?: string): Promise<void> {
  await apiRequest(id ? `${PREFIX[key]}/intents/${enc(id)}` : `${PREFIX[key]}/intents`, { method: id ? "PATCH" : "POST", body: input });
}

export async function deleteAiIntent(key: AssistantKey, id: string): Promise<void> {
  await apiRequest(`${PREFIX[key]}/intents/${enc(id)}`, { method: "DELETE" });
}

export interface FaqRow {
  id: string;
  question: string;
  answer: string;
  active: boolean;
  sort: number;
}

export async function aiFaqs(key: AssistantKey): Promise<FaqRow[]> {
  return list(await apiRequest(`${PREFIX[key]}/faqs`)).map((row) => {
    const f = obj(row);
    return { id: str(f.id), question: str(f.question), answer: str(f.answer), active: bool(f.active), sort: num(f.sort) };
  });
}

export async function saveAiFaq(key: AssistantKey, input: { question: string; answer: string; active: boolean }, id?: string): Promise<void> {
  await apiRequest(id ? `${PREFIX[key]}/faqs/${enc(id)}` : `${PREFIX[key]}/faqs`, { method: id ? "PATCH" : "POST", body: input });
}

export async function deleteAiFaq(key: AssistantKey, id: string): Promise<void> {
  await apiRequest(`${PREFIX[key]}/faqs/${enc(id)}`, { method: "DELETE" });
}

// ───────────────────────── documents ─────────────────────────

export interface DocumentRow {
  id: string;
  title: string;
  /** manual | help_article */
  source: string;
  fileName: string | null;
  charCount: number;
  chunkCount: number;
  embeddedCount: number;
  /** pending | ready | failed | off */
  status: string;
  error: string | null;
  createdAt: string;
  createdBy: string | null;
}

export async function aiDocuments(key: AssistantKey): Promise<DocumentRow[]> {
  const body = obj(await apiRequest(`/v1/admin/ai-desk/${key}/documents`));
  return list(body.items).map((row) => {
    const d = obj(row);
    return {
      id: str(d.id), title: str(d.title), source: str(d.source), fileName: strOrNull(d.fileName), charCount: num(d.charCount), chunkCount: num(d.chunkCount),
      embeddedCount: num(d.embeddedCount), status: str(d.status), error: strOrNull(d.error), createdAt: str(d.createdAt), createdBy: strOrNull(obj(d.createdBy).displayName),
    };
  });
}

/** A document typed or pasted in. */
export async function addAiDocument(key: AssistantKey, title: string, text: string): Promise<void> {
  await apiRequest(`${PREFIX[key]}/documents`, { method: "POST", body: { title, text } });
}

/** Files to learn from (the form data carries them as "files" and an optional "title"). */
export async function uploadAiDocuments(key: AssistantKey, form: FormData): Promise<number> {
  const body = obj(await apiRequest(`/v1/admin/ai-desk/${key}/documents/upload`, { method: "POST", body: form }));
  return list(body.documents).length;
}

export async function deleteAiDocument(key: AssistantKey, id: string): Promise<void> {
  await apiRequest(`${PREFIX[key]}/documents/${enc(id)}`, { method: "DELETE" });
}

// ───────────────────────── example conversations (stayverz) ─────────────────────────

export interface ExampleRow {
  id: string;
  question: string;
  answer: string;
  /** manual | host | auto */
  source: string;
  /** pending | approved | rejected */
  status: string;
  createdAt: string;
}

export async function aiExamples(query: { status?: string; page: number; pageSize: number }): Promise<Page<ExampleRow>> {
  const q: Record<string, string | number> = { scope: "stayverz", page: query.page, pageSize: query.pageSize };
  if (query.status) q.status = query.status;
  const body = obj(await apiRequest("/v1/admin/ai/examples", { query: q }));
  return {
    items: list(body.items).map((row) => {
      const e = obj(row);
      return { id: str(e.id), question: str(e.question), answer: str(e.answer), source: str(e.source), status: str(e.status), createdAt: str(e.createdAt) };
    }),
    total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize),
  };
}

export async function addAiExample(question: string, answer: string): Promise<void> {
  await apiRequest("/v1/admin/ai/examples", { method: "POST", body: { question, answer } });
}

/** approve (optionally with corrected text) | reject | remove */
export async function decideAiExample(id: string, decision: "approve" | "reject" | "remove", edit?: { question?: string; answer?: string }): Promise<void> {
  if (decision === "remove") await apiRequest(`/v1/admin/ai/examples/${enc(id)}`, { method: "DELETE" });
  else await apiRequest(`/v1/admin/ai/examples/${enc(id)}/${decision}`, { method: "POST", body: decision === "approve" ? (edit ?? {}) : {} });
}

// ───────────────────────── try it ─────────────────────────

export interface TryAnswer {
  text: string;
  /** intent | faq | example | ai | handover */
  source: string;
  intent: string | null;
  handover: boolean;
  providerConfigured: boolean;
}

export async function tryAssistant(key: AssistantKey, text: string, history: { role: "user" | "assistant"; content: string }[]): Promise<TryAnswer> {
  const body = obj(await apiRequest(`/v1/admin/ai-desk/${key}/try`, { method: "POST", body: { text, history } }));
  return { text: str(body.text), source: str(body.source), intent: strOrNull(body.intent), handover: bool(body.handover), providerConfigured: bool(body.providerConfigured) };
}
