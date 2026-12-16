/*
 * File: features/admin/components/live-ai.tsx — the AI assistants page on the Stayverz API (web Sprint 13).
 *
 * Why: staff set up the three assistants Stayverz runs and see whether they are ready to switch on.
 *
 *   LiveAiOverview   /admin/ai — the three side by side: on or off, how many intents, FAQs and documents each has,
 *                    how far its documents are trained, examples waiting; a warning when no AI provider is set up.
 *   LiveAiAssistant  /admin/ai?assistant=stayverz|staff|help&tab=… — one assistant:
 *                      overview   switches (with links to change them in Settings), usage over 30 days, training,
 *                                 the vector store's advice
 *                      intents    the questions it recognises and its fixed answer (English, Bangla), reply or hand
 *                                 over to a person; add, change, switch on / off, delete
 *                      faqs       questions and answers; add, change, delete
 *                      documents  what it learns from: typed text or uploaded files, with training state; remove
 *                      examples   (stayverz) example conversations: approve or reject suggested ones, add, remove
 *                      try        a test chat (AiTryChat); nothing is sent to anyone
 *
 * The layout is plain on purpose: the redesign will restyle it.
 * Data: services/stayverz/ai.ts. Actions: features/admin/ai-live-actions.ts.
 */
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { DetailList, EmptyState, PageHeader, Panel, TextLink } from "@/components/admin/ui";
import {
  addDocumentAction,
  addExampleAction,
  deleteDocumentAction,
  deleteFaqAction,
  deleteIntentAction,
  exampleAction,
  intentOnOffAction,
  saveFaqAction,
  saveIntentAction,
} from "@/features/admin/ai-live-actions";
import { AiTryChat } from "@/features/admin/components/ai-try-chat";
import { AiUpload } from "@/features/admin/components/ai-upload";
import { settingSlug } from "@/features/admin/setting-values";
import { formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { AssistantDetail, AssistantKey, AssistantSummary, DocumentRow, ExampleRow, FaqRow, IntentRow } from "@/services/stayverz/ai";
import type { Page } from "@/types/admin";

type Params = Record<string, string | string[] | undefined>;
export const AI_TABS = ["overview", "intents", "faqs", "documents", "examples", "try"] as const;
export type AiTab = (typeof AI_TABS)[number];

/** Training: "12 of 40 parts ready", or that there is nothing to train. */
function training(s: AssistantSummary, i18n: I18n) {
  const { t, format } = i18n;
  if (!s.documents.chunks) return t("admin.aiDesk.noDocuments");
  return s.documents.trained ? t("admin.aiDesk.trained") : t("admin.aiDesk.training", { done: format.number(s.documents.embedded), total: format.number(s.documents.chunks) });
}

function StatusBadges({ s, i18n }: { s: AssistantSummary; i18n: I18n }) {
  const { t } = i18n;
  return (
    <span className="flex flex-wrap gap-1">
      <Badge tone={s.enabled ? "success" : "neutral"}>{s.enabled ? t("admin.aiDesk.on") : t("admin.aiDesk.off")}</Badge>
      {s.documents.failed ? <Badge tone="danger">{t("admin.aiDesk.failedDocs", { count: s.documents.failed })}</Badge> : null}
      {s.examplesPending ? <Badge tone="warning">{t("admin.aiDesk.examplesWaiting", { count: s.examplesPending })}</Badge> : null}
    </span>
  );
}

export function LiveAiOverview({ data, i18n }: { data: { providerConfigured: boolean; providers: string[]; items: AssistantSummary[] }; i18n: I18n }) {
  const { t, format } = i18n;
  return (
    <>
      <PageHeader title={t("admin.aiDesk.title")} description={t("admin.aiDesk.subtitle")} />
      {!data.providerConfigured ? <p className="mb-5 rounded-control bg-warning-tint px-4 py-3 text-small text-warning">{t("admin.aiDesk.noProvider")}</p> : null}
      <div className="grid gap-5 wide:grid-cols-3">
        {data.items.map((s) => (
          <Panel key={s.key} title={t(`admin.aiDesk.name.${s.key}` as MessageKey)} description={t(`admin.aiDesk.what.${s.key}` as MessageKey)} actions={<TextLink href={`/admin/ai?assistant=${s.key}`}>{t("admin.aiDesk.open")}</TextLink>}>
            <div className="grid gap-3">
              <StatusBadges s={s} i18n={i18n} />
              <DetailList
                items={[
                  { label: t("admin.aiDesk.intents"), value: t("admin.aiDesk.activeOf", { active: format.number(s.intents.active), total: format.number(s.intents.total) }) },
                  { label: t("admin.aiDesk.faqs"), value: t("admin.aiDesk.activeOf", { active: format.number(s.faqs.active), total: format.number(s.faqs.total) }) },
                  { label: t("admin.aiDesk.documents"), value: `${format.number(s.documents.total)} · ${training(s, i18n)}` },
                ]}
              />
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}

export function LiveAiAssistant({
  i18n,
  params,
  detail,
  tab,
  intents,
  faqs,
  documents,
  examples,
}: {
  i18n: I18n;
  params: Params;
  detail: AssistantDetail;
  tab: AiTab;
  intents: IntentRow[] | null;
  faqs: FaqRow[] | null;
  documents: DocumentRow[] | null;
  examples: Page<ExampleRow> | null;
}) {
  const { t, format, language } = i18n;
  const key: AssistantKey = detail.key;
  const when = (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—");
  const word = (prefix: string, value: string) => t(`${prefix}.${value}` as MessageKey) || value;
  const tabs = [
    { value: "", label: t("admin.aiDesk.tab.overview") },
    { value: "intents", label: t("admin.aiDesk.intents"), count: detail.intents.total },
    { value: "faqs", label: t("admin.aiDesk.faqs"), count: detail.faqs.total },
    { value: "documents", label: t("admin.aiDesk.documents"), count: detail.documents.total },
    ...(key === "stayverz" ? [{ value: "examples", label: t("admin.aiDesk.examples"), count: detail.examplesPending }] : []),
    { value: "try", label: t("admin.aiDesk.tab.try") },
  ];

  // ── intents ──
  const intentFields = (row?: IntentRow) => [
    { name: "name", label: t("admin.aiDesk.intentName"), type: "text" as const, required: true, initial: row?.name },
    { name: "code", label: t("admin.aiDesk.code"), type: "text" as const, required: true, initial: row?.code, helper: t("admin.aiDesk.codeHelp") },
    { name: "examples", label: t("admin.aiDesk.phrases"), type: "textarea" as const, required: true, initial: row?.examples.join("\n"), helper: t("admin.aiDesk.phrasesHelp") },
    { name: "response", label: t("admin.aiDesk.response"), type: "textarea" as const, required: true, initial: row?.response },
    { name: "responseBn", label: t("admin.aiDesk.responseBn"), type: "textarea" as const, initial: row?.responseBn ?? "" },
    { name: "action", label: t("admin.aiDesk.then"), type: "select" as const, initial: row?.action ?? "reply", options: [{ value: "reply", label: t("admin.aiDesk.action.reply") }, { value: "handover", label: t("admin.aiDesk.action.handover") }] },
    { name: "active", label: t("admin.common.status"), type: "select" as const, initial: row && !row.active ? "off" : "on", options: [{ value: "on", label: t("admin.aiDesk.on") }, { value: "off", label: t("admin.aiDesk.off") }] },
  ];
  const intentColumns: Column<IntentRow>[] = [
    { key: "name", header: t("admin.aiDesk.intentName"), cell: (r) => <span className="grid gap-0.5"><span className="font-semibold text-ink">{r.name}</span><span className="text-caption text-ink-subtle">{r.code} · {t("admin.aiDesk.phraseCount", { count: r.examples.length })}</span></span> },
    { key: "response", header: t("admin.aiDesk.response"), cell: (r) => <span className="line-clamp-2 text-small text-ink-secondary">{r.response}</span>, desktopOnly: true },
    { key: "action", header: t("admin.aiDesk.then"), cell: (r) => <Badge tone={r.action === "handover" ? "warning" : "neutral"}>{word("admin.aiDesk.action", r.action)}</Badge> },
    { key: "active", header: t("admin.common.status"), cell: (r) => <Badge tone={r.active ? "success" : "neutral"}>{r.active ? t("admin.aiDesk.on") : t("admin.aiDesk.off")}</Badge> },
    {
      key: "actions",
      header: t("admin.moderation.actions"),
      control: true,
      cell: (r) => (
        <span className="flex flex-wrap gap-1">
          <FormDialog action={saveIntentAction.bind(null, key, r.id)} label={t("admin.aiDesk.edit")} title={t("admin.aiDesk.editIntent", { name: r.name })} fields={intentFields(r)} reason="none" successMessage={t("admin.aiDesk.saved")} />
          <ActionButton action={intentOnOffAction.bind(null, key, r, !r.active)} label={r.active ? t("admin.aiDesk.switchOff") : t("admin.aiDesk.switchOn")} confirmTitle={r.active ? t("admin.aiDesk.switchOffTitle", { name: r.name }) : t("admin.aiDesk.switchOnTitle", { name: r.name })} reason="none" variant="ghost" successMessage={t("admin.aiDesk.saved")} />
          <ActionButton action={deleteIntentAction.bind(null, key, r.id)} label={t("admin.aiDesk.delete")} confirmTitle={t("admin.aiDesk.deleteTitle", { name: r.name })} reason="none" variant="danger" successMessage={t("admin.aiDesk.deleted")} />
        </span>
      ),
    },
  ];

  // ── FAQs ──
  const faqFields = (row?: FaqRow) => [
    { name: "question", label: t("admin.aiDesk.question"), type: "text" as const, required: true, initial: row?.question },
    { name: "answer", label: t("admin.aiDesk.answer"), type: "textarea" as const, required: true, initial: row?.answer },
    { name: "active", label: t("admin.common.status"), type: "select" as const, initial: row && !row.active ? "off" : "on", options: [{ value: "on", label: t("admin.aiDesk.on") }, { value: "off", label: t("admin.aiDesk.off") }] },
  ];
  const faqColumns: Column<FaqRow>[] = [
    { key: "q", header: t("admin.aiDesk.question"), cell: (r) => <span className="font-medium text-ink">{r.question}</span> },
    { key: "a", header: t("admin.aiDesk.answer"), cell: (r) => <span className="line-clamp-3 text-small text-ink-secondary">{r.answer}</span>, desktopOnly: true },
    { key: "active", header: t("admin.common.status"), cell: (r) => <Badge tone={r.active ? "success" : "neutral"}>{r.active ? t("admin.aiDesk.on") : t("admin.aiDesk.off")}</Badge> },
    {
      key: "actions",
      header: t("admin.moderation.actions"),
      control: true,
      cell: (r) => (
        <span className="flex flex-wrap gap-1">
          <FormDialog action={saveFaqAction.bind(null, key, r.id)} label={t("admin.aiDesk.edit")} title={t("admin.aiDesk.editFaq")} fields={faqFields(r)} reason="none" successMessage={t("admin.aiDesk.saved")} />
          <ActionButton action={deleteFaqAction.bind(null, key, r.id)} label={t("admin.aiDesk.delete")} confirmTitle={t("admin.aiDesk.deleteFaqTitle")} reason="none" variant="danger" successMessage={t("admin.aiDesk.deleted")} />
        </span>
      ),
    },
  ];

  // ── documents ──
  const docColumns: Column<DocumentRow>[] = [
    { key: "title", header: t("admin.aiDesk.docTitle"), cell: (d) => <span className="grid gap-0.5"><span className="font-semibold text-ink">{d.title}</span><span className="text-caption text-ink-subtle">{d.fileName ?? (d.source === "help_article" ? t("admin.aiDesk.fromHelp") : t("admin.aiDesk.typed"))} · {t("admin.aiDesk.chars", { count: format.number(d.charCount) })}</span></span> },
    {
      key: "status",
      header: t("admin.aiDesk.trainingCol"),
      cell: (d) => (
        <span className="grid gap-0.5">
          <Badge tone={d.status === "ready" ? "success" : d.status === "failed" ? "danger" : "neutral"}>{word("admin.aiDesk.docStatus", d.status)}</Badge>
          <span className="text-caption text-ink-subtle">{t("admin.aiDesk.parts", { done: format.number(d.embeddedCount), total: format.number(d.chunkCount) })}</span>
          {d.error ? <span className="text-caption text-danger">{d.error}</span> : null}
        </span>
      ),
    },
    { key: "by", header: t("admin.aiDesk.added"), cell: (d) => `${d.createdBy ?? "—"} · ${when(d.createdAt)}`, desktopOnly: true },
    {
      key: "actions",
      header: t("admin.moderation.actions"),
      control: true,
      cell: (d) => (d.source === "help_article" ? <span className="text-caption text-ink-subtle">{t("admin.aiDesk.helpManaged")}</span> : <ActionButton action={deleteDocumentAction.bind(null, key, d.id)} label={t("admin.aiDesk.remove")} confirmTitle={t("admin.aiDesk.removeDocTitle", { name: d.title })} reason="none" variant="danger" successMessage={t("admin.aiDesk.deleted")} />),
    },
  ];

  // ── examples (stayverz) ──
  const exampleColumns: Column<ExampleRow>[] = [
    { key: "q", header: t("admin.aiDesk.question"), cell: (e) => <span className="font-medium text-ink">{e.question}</span> },
    { key: "a", header: t("admin.aiDesk.answer"), cell: (e) => <span className="line-clamp-3 text-small text-ink-secondary">{e.answer}</span>, desktopOnly: true },
    { key: "from", header: t("admin.aiDesk.from"), cell: (e) => `${word("admin.aiDesk.exampleSource", e.source)} · ${when(e.createdAt)}`, desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (e) => <Badge tone={e.status === "approved" ? "success" : e.status === "rejected" ? "neutral" : "warning"}>{word("admin.aiDesk.exampleStatus", e.status)}</Badge> },
    {
      key: "actions",
      header: t("admin.moderation.actions"),
      control: true,
      cell: (e) => (
        <span className="flex flex-wrap gap-1">
          {e.status !== "approved" ? <ActionButton action={exampleAction.bind(null, e.id, "approve")} label={t("admin.aiDesk.approve")} confirmTitle={t("admin.aiDesk.approveTitle")} reason="none" variant="secondary" successMessage={t("admin.aiDesk.saved")} /> : null}
          {e.status === "pending" ? <ActionButton action={exampleAction.bind(null, e.id, "reject")} label={t("admin.aiDesk.reject")} confirmTitle={t("admin.aiDesk.rejectTitle")} reason="none" variant="ghost" successMessage={t("admin.aiDesk.saved")} /> : null}
          <ActionButton action={exampleAction.bind(null, e.id, "remove")} label={t("admin.aiDesk.remove")} confirmTitle={t("admin.aiDesk.removeExampleTitle")} reason="none" variant="danger" successMessage={t("admin.aiDesk.deleted")} />
        </span>
      ),
    },
  ];

  const settingLink = (settingKey: string, on: boolean, label: string) => (
    <span className="flex items-center gap-2">
      <Badge tone={on ? "success" : "neutral"}>{on ? t("admin.aiDesk.on") : t("admin.aiDesk.off")}</Badge>
      <TextLink href={`/admin/settings/${settingSlug(settingKey)}`}>{label}</TextLink>
    </span>
  );

  return (
    <>
      <PageHeader back={{ href: "/admin/ai", label: t("admin.aiDesk.title") }} title={t(`admin.aiDesk.name.${key}` as MessageKey)} description={t(`admin.aiDesk.what.${key}` as MessageKey)} actions={<StatusBadges s={detail} i18n={i18n} />} />
      {!detail.providerConfigured ? <p className="mb-5 rounded-control bg-warning-tint px-4 py-3 text-small text-warning">{t("admin.aiDesk.noProvider")}</p> : null}
      <FilterTabs pathname="/admin/ai" params={params} name="tab" options={tabs} />

      {tab === "overview" ? (
        <div className="grid gap-5 wide:grid-cols-2">
          <Panel title={t("admin.aiDesk.switches")} description={t("admin.aiDesk.switchesHelp")}>
            <DetailList
              items={[
                { label: t("admin.aiDesk.switchAll"), value: settingLink(detail.switches.ai.key, detail.switches.ai.on, t("admin.aiDesk.change")) },
                { label: t("admin.aiDesk.switchThis"), value: settingLink(detail.switches.assistant.key, detail.switches.assistant.on, t("admin.aiDesk.change")) },
                { label: t("admin.aiDesk.provider"), value: detail.providerConfigured ? detail.providers.join(" → ") : t("admin.aiDesk.none") },
              ]}
            />
          </Panel>
          <Panel title={t("admin.aiDesk.usageTitle")} description={t("admin.aiDesk.usageHelp", { from: detail.usage.from, to: detail.usage.to })}>
            <DetailList
              items={[
                { label: t("admin.aiDesk.calls"), value: format.number(detail.usage.calls) },
                { label: t("admin.aiDesk.failedCalls"), value: format.number(detail.usage.failed) },
                { label: t("admin.aiDesk.tokens"), value: t("admin.aiDesk.tokensValue", { input: format.number(detail.usage.inputTokens), output: format.number(detail.usage.outputTokens) }) },
              ]}
            />
          </Panel>
          <Panel title={t("admin.aiDesk.knowledge")} description={t("admin.aiDesk.knowledgeHelp")}>
            <DetailList
              items={[
                { label: t("admin.aiDesk.intents"), value: t("admin.aiDesk.activeOf", { active: format.number(detail.intents.active), total: format.number(detail.intents.total) }) },
                { label: t("admin.aiDesk.faqs"), value: t("admin.aiDesk.activeOf", { active: format.number(detail.faqs.active), total: format.number(detail.faqs.total) }) },
                { label: t("admin.aiDesk.documents"), value: `${format.number(detail.documents.total)} · ${training(detail, i18n)}` },
              ]}
            />
          </Panel>
          <Panel title={t("admin.aiDesk.search")} description={t("admin.aiDesk.searchHelp")}>
            <DetailList
              items={[
                { label: t("admin.aiDesk.searchMode"), value: word("admin.aiDesk.searchModeValue", detail.vectorStore.search) },
                { label: t("admin.aiDesk.model"), value: detail.vectorStore.model ?? "—" },
              ]}
            />
            {detail.vectorStore.advice.length ? (
              <ul className="mt-3 grid gap-1 text-small text-warning">
                {detail.vectorStore.advice.map((a) => <li key={a}>{a}</li>)}
              </ul>
            ) : null}
          </Panel>
        </div>
      ) : tab === "intents" ? (
        <Panel
          title={t("admin.aiDesk.intents")}
          description={t("admin.aiDesk.intentsHelp")}
          actions={<FormDialog action={saveIntentAction.bind(null, key, null)} label={t("admin.aiDesk.addIntent")} title={t("admin.aiDesk.addIntent")} fields={intentFields()} reason="none" variant="primary" successMessage={t("admin.aiDesk.saved")} />}
          flush
        >
          <DataTable page={{ items: intents ?? [], total: intents?.length ?? 0, page: 1, pageSize: Math.max(1, intents?.length ?? 1) }} columns={intentColumns} rowKey={(r) => r.id} pathname="/admin/ai" params={params} emptyTitle={t("admin.aiDesk.noIntents")} />
        </Panel>
      ) : tab === "faqs" ? (
        <Panel
          title={t("admin.aiDesk.faqs")}
          description={t("admin.aiDesk.faqsHelp")}
          actions={<FormDialog action={saveFaqAction.bind(null, key, null)} label={t("admin.aiDesk.addFaq")} title={t("admin.aiDesk.addFaq")} fields={faqFields()} reason="none" variant="primary" successMessage={t("admin.aiDesk.saved")} />}
          flush
        >
          <DataTable page={{ items: faqs ?? [], total: faqs?.length ?? 0, page: 1, pageSize: Math.max(1, faqs?.length ?? 1) }} columns={faqColumns} rowKey={(r) => r.id} pathname="/admin/ai" params={params} emptyTitle={t("admin.aiDesk.noFaqs")} />
        </Panel>
      ) : tab === "documents" ? (
        <Panel
          title={t("admin.aiDesk.documents")}
          description={t("admin.aiDesk.documentsHelp")}
          actions={
            <span className="flex flex-wrap items-center gap-2">
              <AiUpload assistant={key} pdf={detail.vectorStore.pdf} docx={detail.vectorStore.docx} />
              <FormDialog action={addDocumentAction.bind(null, key)} label={t("admin.aiDesk.addText")} title={t("admin.aiDesk.addText")} description={t("admin.aiDesk.addTextHelp")} fields={[{ name: "title", label: t("admin.aiDesk.docTitle"), type: "text", required: true }, { name: "text", label: t("admin.aiDesk.docText"), type: "textarea", required: true }]} reason="none" successMessage={t("admin.aiDesk.saved")} />
            </span>
          }
          flush
        >
          {documents && documents.length ? <DataTable page={{ items: documents, total: documents.length, page: 1, pageSize: documents.length }} columns={docColumns} rowKey={(d) => d.id} pathname="/admin/ai" params={params} emptyTitle={t("admin.aiDesk.noDocuments")} /> : <EmptyState title={t("admin.aiDesk.noDocuments")} />}
        </Panel>
      ) : tab === "examples" && examples ? (
        <Panel
          title={t("admin.aiDesk.examples")}
          description={t("admin.aiDesk.examplesHelp")}
          actions={<FormDialog action={addExampleAction} label={t("admin.aiDesk.addExample")} title={t("admin.aiDesk.addExample")} fields={[{ name: "question", label: t("admin.aiDesk.question"), type: "text", required: true }, { name: "answer", label: t("admin.aiDesk.answer"), type: "textarea", required: true }]} reason="none" variant="primary" successMessage={t("admin.aiDesk.saved")} />}
          flush
        >
          <DataTable page={examples} columns={exampleColumns} rowKey={(e) => e.id} pathname="/admin/ai" params={params} emptyTitle={t("admin.aiDesk.noExamples")} />
        </Panel>
      ) : tab === "try" ? (
        <AiTryChat assistant={key} />
      ) : null}
    </>
  );
}
