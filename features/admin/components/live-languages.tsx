/*
 * File: features/admin/components/live-languages.tsx — the Languages page on the Stayverz API (web Sprint 11).
 *
 * Why: when Languages are live (config/live-areas.ts) these replace the sample-data languages and translations that
 * used to sit at the bottom of Settings. The layout is kept plain on purpose: the redesign will restyle it.
 *
 *   LiveLanguages      /admin/settings/languages — every language with how much of English it has, what is
 *                      missing, placeholder problems and the last change; add, change, switch on / off, make
 *                      default, remove; "Translate" opens one language.
 *   LiveLanguageTexts  /admin/settings/languages?code=bn — that language's texts next to English: tabs All /
 *                      Missing / Translated / Problems with counts, a section filter with what is missing in each,
 *                      search; change a text or put the English text back.
 *
 * Data: services/stayverz/languages.ts. Actions: features/admin/language-live-actions.ts.
 */
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader, Panel, TextLink } from "@/components/admin/ui";
import {
  addLanguageAction,
  editLanguageAction,
  languageOnOffAction,
  makeDefaultLanguageAction,
  removeLanguageAction,
  removeTextAction,
  saveTextAction,
} from "@/features/admin/language-live-actions";
import { formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils/cn";
import type { LanguageRow, TextRow, TextsPage } from "@/services/stayverz/languages";

type Params = Record<string, string | string[] | undefined>;

/** The fields of the add and change dialogs (code only when adding). */
function languageFields(i18n: I18n, row?: LanguageRow) {
  const { t } = i18n;
  return [
    ...(row ? [] : [{ name: "code", label: t("admin.languages.code"), type: "text" as const, required: true, helper: t("admin.languages.codeHelp") }]),
    { name: "name", label: t("admin.languages.name"), type: "text" as const, required: true, initial: row?.name },
    { name: "nativeName", label: t("admin.languages.nativeName"), type: "text" as const, required: true, initial: row?.nativeName, helper: t("admin.languages.nativeNameHelp") },
    {
      name: "direction",
      label: t("admin.languages.direction"),
      type: "select" as const,
      initial: row?.direction ?? "ltr",
      options: [{ value: "ltr", label: t("admin.languages.ltr") }, { value: "rtl", label: t("admin.languages.rtl") }],
    },
    { name: "sort", label: t("admin.languages.sort"), type: "number" as const, min: 0, max: 1000, initial: row ? String(row.sort) : "", helper: t("admin.languages.sortHelp") },
    ...(row ? [] : [{ name: "active", label: t("admin.common.status"), type: "select" as const, initial: "off", options: [{ value: "off", label: t("admin.languages.offUntilReady") }, { value: "on", label: t("admin.languages.onNow") }] }]),
  ];
}

export function LiveLanguages({ data, i18n, canManage }: { data: { base: string; totalKeys: number; items: LanguageRow[] }; i18n: I18n; canManage: boolean }) {
  const { t, format, language } = i18n;
  const when = (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—");

  const columns: Column<LanguageRow>[] = [
    {
      key: "name",
      header: t("admin.languages.language"),
      cell: (l) => (
        <span className="grid gap-0.5">
          <span className="font-semibold text-ink">{l.name} <span className="font-normal text-ink-subtle">· {l.nativeName} · {l.code}</span></span>
          <span className="flex flex-wrap gap-1">
            {l.isBase ? <Badge tone="neutral">{t("admin.languages.base")}</Badge> : null}
            {l.isDefault ? <Badge tone="teal">{t("admin.languages.default")}</Badge> : null}
            <Badge tone={l.active ? "success" : "neutral"}>{l.active ? t("admin.languages.on") : t("admin.languages.off")}</Badge>
            {l.direction === "rtl" ? <Badge tone="neutral">{t("admin.languages.rtl")}</Badge> : null}
          </span>
        </span>
      ),
    },
    {
      key: "progress",
      header: t("admin.languages.progress"),
      cell: (l) => (
        <span className="grid min-w-32 gap-1">
          <span className="text-small text-ink">{t("admin.languages.translatedOf", { done: format.number(l.translated), total: format.number(data.totalKeys), percent: l.percent })}</span>
          {/* a plain bar: how much of English this language has */}
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true"><span className={cn("block h-full rounded-full", l.percent >= 100 ? "bg-success" : "bg-primary")} style={{ width: `${Math.min(100, l.percent)}%` }} /></span>
        </span>
      ),
    },
    { key: "missing", header: t("admin.languages.missing"), cell: (l) => (l.missing ? <span className="font-medium text-warning">{format.number(l.missing)}</span> : "0"), align: "right" },
    { key: "problems", header: t("admin.languages.problems"), cell: (l) => (l.problems ? <span className="font-medium text-danger">{format.number(l.problems)}</span> : "0"), align: "right", desktopOnly: true },
    { key: "changed", header: t("admin.languages.lastChange"), cell: (l) => (l.lastChangedAt ? `${l.lastChangedBy?.displayName ?? "—"} · ${when(l.lastChangedAt)}` : "—"), desktopOnly: true },
    {
      key: "actions",
      header: t("admin.moderation.actions"),
      control: true,
      cell: (l) => (
        <span className="flex flex-wrap items-center gap-2">
          <TextLink href={`/admin/settings/languages?code=${encodeURIComponent(l.code)}${l.missing ? "&state=missing" : ""}`}>{l.isBase ? t("admin.languages.texts") : t("admin.languages.translate")}</TextLink>
          {canManage ? (
            <>
              <FormDialog action={editLanguageAction.bind(null, l.code)} label={t("admin.languages.edit")} title={t("admin.languages.editTitle", { name: l.name })} fields={languageFields(i18n, l)} reason="none" successMessage={t("admin.languages.saved")} />
              {!l.isDefault ? <ActionButton action={languageOnOffAction.bind(null, l.code, !l.active)} label={l.active ? t("admin.languages.switchOff") : t("admin.languages.switchOn")} confirmTitle={l.active ? t("admin.languages.switchOffTitle", { name: l.name }) : t("admin.languages.switchOnTitle", { name: l.name, percent: l.percent })} reason="none" variant="ghost" successMessage={t("admin.languages.saved")} /> : null}
              {l.active && !l.isDefault ? <ActionButton action={makeDefaultLanguageAction.bind(null, l.code)} label={t("admin.languages.makeDefault")} confirmTitle={t("admin.languages.makeDefaultTitle", { name: l.name })} confirmBody={t("admin.languages.makeDefaultBody")} reason="none" variant="ghost" successMessage={t("admin.languages.saved")} /> : null}
              {!l.isBase && !l.isDefault ? <ActionButton action={removeLanguageAction.bind(null, l.code)} label={t("admin.languages.remove")} confirmTitle={t("admin.languages.removeTitle", { name: l.name })} confirmBody={t("admin.languages.removeBody")} reason="none" variant="danger" successMessage={t("admin.languages.removed")} /> : null}
            </>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/admin/settings", label: t("admin.settings.title") }}
        title={t("admin.languages.title")}
        description={t("admin.languages.subtitle", { total: format.number(data.totalKeys) })}
        actions={canManage ? <FormDialog action={addLanguageAction} label={t("admin.languages.add")} title={t("admin.languages.add")} description={t("admin.languages.addHelp")} fields={languageFields(i18n)} reason="none" variant="primary" successMessage={t("admin.languages.added")} /> : null}
      />
      <DataTable page={{ items: data.items, total: data.items.length, page: 1, pageSize: Math.max(1, data.items.length) }} columns={columns} rowKey={(l) => l.code} pathname="/admin/settings/languages" params={{}} emptyTitle={t("admin.languages.none")} />
    </>
  );
}

export function LiveLanguageTexts({ page, i18n, params, canManage }: { page: TextsPage; i18n: I18n; params: Params; canManage: boolean }) {
  const { t, format, language } = i18n;
  const when = (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—");
  const lang = page.language;
  const views = [
    { value: "", label: t("admin.common.all"), count: page.counts.all ?? 0 },
    { value: "missing", label: t("admin.languages.missing"), count: page.counts.missing ?? 0 },
    { value: "translated", label: t("admin.languages.translated"), count: page.counts.translated ?? 0 },
    { value: "problems", label: t("admin.languages.problems"), count: page.counts.problems ?? 0 },
  ];
  // English texts are edited the same way; there is nothing to compare them with
  const columns: Column<TextRow>[] = [
    {
      key: "key",
      header: t("admin.languages.key"),
      cell: (r) => (
        <span className="grid gap-0.5">
          <span className="break-all font-mono text-caption text-ink">{r.key}</span>
          <span className="text-caption text-ink-subtle">{r.namespace}</span>
        </span>
      ),
    },
    ...(lang.isBase ? [] : [{ key: "base", header: t("admin.languages.english"), cell: (r: TextRow) => <span className="whitespace-pre-line text-small text-ink-secondary">{r.base ?? "—"}</span> }]),
    {
      key: "value",
      header: lang.isBase ? t("admin.languages.english") : `${lang.name} · ${lang.nativeName}`,
      cell: (r) =>
        r.missing ? (
          <span className="text-small italic text-warning">{t("admin.languages.notYet")}</span>
        ) : (
          <span className="grid gap-1">
            <span className="whitespace-pre-line text-small text-ink" dir={lang.direction === "rtl" ? "rtl" : undefined}>{r.value}</span>
            {r.problems.length ? <span className="text-caption font-medium text-danger">{t("admin.languages.lacks", { placeholders: r.problems.join(" ") })}</span> : null}
          </span>
        ),
    },
    { key: "changed", header: t("admin.languages.lastChange"), cell: (r) => (r.updatedAt ? `${r.updatedBy?.displayName ?? "—"} · ${when(r.updatedAt)}` : "—"), desktopOnly: true },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("admin.moderation.actions"),
            control: true,
            cell: (r: TextRow) => (
              <span className="flex flex-wrap gap-1">
                <FormDialog
                  action={saveTextAction.bind(null, lang.code, r.namespace, r.key)}
                  label={r.missing ? t("admin.languages.translateOne") : t("admin.languages.edit")}
                  title={`${r.namespace} · ${r.key}`}
                  description={r.base && !lang.isBase ? t("admin.languages.englishSays", { text: r.base }) : undefined}
                  fields={[{ name: "value", label: lang.name, type: "textarea", required: true, initial: r.value ?? "", helper: t("admin.languages.placeholdersHelp") }]}
                  reason="none"
                  variant={r.missing ? "primary" : "secondary"}
                  successMessage={t("admin.languages.textSaved")}
                />
                {!r.missing && !lang.isBase ? <ActionButton action={removeTextAction.bind(null, lang.code, r.namespace, r.key)} label={t("admin.languages.useEnglish")} confirmTitle={t("admin.languages.useEnglishTitle")} reason="none" variant="ghost" successMessage={t("admin.languages.textRemoved")} /> : null}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader back={{ href: "/admin/settings/languages", label: t("admin.languages.title") }} title={`${lang.name} · ${lang.nativeName}`} description={lang.isBase ? t("admin.languages.baseHelp") : t("admin.languages.textsHelp")} />
      <FilterTabs pathname="/admin/settings/languages" params={params} name="state" options={views} />
      <ListToolbar
        placeholder={t("admin.languages.search")}
        filters={[{ name: "namespace", label: t("admin.languages.anySection"), options: page.namespaces.map((n) => ({ value: n.namespace, label: n.missing ? `${n.namespace} (${t("admin.languages.missingCount", { count: format.number(n.missing) })})` : n.namespace })) }]}
      />
      <Panel flush>
        <DataTable page={page} columns={columns} rowKey={(r) => `${r.namespace}.${r.key}`} pathname="/admin/settings/languages" params={params} emptyTitle={t("admin.languages.noTexts")} />
      </Panel>
    </>
  );
}
