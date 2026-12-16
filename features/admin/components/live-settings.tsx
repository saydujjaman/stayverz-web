/*
 * File: features/admin/components/live-settings.tsx — platform settings on the Stayverz API (web Sprint 7).
 *
 * Why: when Settings is live (config/live-areas.ts), /admin/settings lists every API setting by group, with the
 * value in effect in people's units (taka, percent, hours, day names), whether staff changed it, and the categories,
 * hosts or listings that have their own value. /admin/settings/:key shows one setting: change or reset the platform
 * value, add / change / remove a value for one category, host or listing, and the full change history.
 *
 *   LiveSettingsList  the list (search, group, "changed only")
 *   LiveSettingPage   one setting
 *
 * Data: services/stayverz/settings.ts (GET /v1/admin/settings[/:key]). Actions: features/admin/settings-live-actions.ts.
 * Only settings the API marks canEdit get buttons (settings.write; security settings need a super admin).
 */
import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { FilterTabs } from "@/components/admin/data-table";
import { FormDialog, type FormDialogField } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { Badge } from "@/components/admin/badge";
import { DetailList, EmptyState, PageHeader, Panel, TextLink } from "@/components/admin/ui";
import { clearSettingAction, saveOverrideAction, saveSettingAction } from "@/features/admin/settings-live-actions";
import { settingSlug, toInput, unitOf, type SettingLimits } from "@/features/admin/setting-values";
import { formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { PlatformSetting, SettingChange, SettingScope } from "@/services/stayverz/settings";

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
/** "chat_contact" → "Chat contact" for groups without a translation. */
const humanize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—");

/** A value in people's words: taka, percent, Yes / No, day names, hours … */
function show(setting: Pick<PlatformSetting, "key" | "valueType">, value: unknown, i18n: I18n): string {
  const { t, format } = i18n;
  if (value === null || value === undefined || value === "") return "—";
  switch (setting.valueType) {
    case "boolean":
      return t(value === true ? "admin.platformSettings.yes" : "admin.platformSettings.no");
    case "percent_bp":
      return typeof value === "number" ? format.percent(value / 10_000) : String(value);
    case "money_paisa":
      return typeof value === "number" ? format.money(value / 100) : String(value);
    case "integer":
    case "number": {
      if (typeof value !== "number") return String(value);
      const unit = unitOf(setting.key);
      return unit ? t(`admin.platformSettings.unit.${unit}` as MessageKey, { count: format.number(value) }) : format.number(value);
    }
    case "weekdays":
      return Array.isArray(value) ? (value.length ? value.map((d) => t(`admin.platformSettings.weekday.${String(d)}` as MessageKey)).join(", ") : t("admin.platformSettings.none")) : String(value);
    case "json": {
      const text = JSON.stringify(value);
      return text.length > 80 ? `${text.slice(0, 77)}…` : text;
    }
    default:
      return String(value);
  }
}

/** The form field for a value of this setting's type. */
function valueField(s: PlatformSetting, initial: unknown, i18n: I18n): FormDialogField {
  const { t } = i18n;
  const base = { name: "value", label: t("admin.platformSettings.value"), required: s.valueType !== "string", initial: toInput(s.valueType, initial) };
  const range = (scale: number) => [s.constraints.min, s.constraints.max].some((x) => x !== undefined)
    ? t("admin.platformSettings.between", { min: s.constraints.min !== undefined ? String(s.constraints.min / scale) : "—", max: s.constraints.max !== undefined ? String(s.constraints.max / scale) : "—" })
    : undefined;
  switch (s.valueType) {
    case "boolean":
      return { ...base, type: "select", options: [{ value: "true", label: t("admin.platformSettings.yes") }, { value: "false", label: t("admin.platformSettings.no") }] };
    case "enum":
      return { ...base, type: "select", options: (s.constraints.options ?? []).map((o) => ({ value: o, label: humanize(o) })) };
    case "percent_bp":
      return { ...base, type: "number", helper: [t("admin.platformSettings.inPercent"), range(100)].filter(Boolean).join(" · ") };
    case "money_paisa":
      return { ...base, type: "number", helper: [t("admin.platformSettings.inTaka"), range(100)].filter(Boolean).join(" · ") };
    case "integer":
    case "number": {
      const unit = unitOf(s.key);
      return { ...base, type: "number", helper: [unit ? t(`admin.platformSettings.unitHelp.${unit}` as MessageKey) : null, range(1)].filter(Boolean).join(" · ") || undefined };
    }
    case "weekdays":
      return { ...base, type: "checkboxes", required: false, options: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: String(d), label: t(`admin.platformSettings.weekday.${d}` as MessageKey) })) };
    case "json":
      return { ...base, type: "textarea", helper: t("admin.platformSettings.jsonHelp") };
    default:
      return { ...base, type: "text", helper: s.constraints.maxLength ? t("admin.platformSettings.maxLength", { count: String(s.constraints.maxLength) }) : undefined };
  }
}

const limitsOf = (s: PlatformSetting): SettingLimits => s.constraints;

/** Edit and reset buttons for the platform value. */
function platformActions(s: PlatformSetting, i18n: I18n): ReactNode {
  const { t } = i18n;
  if (!s.canEdit) return null;
  return (
    <>
      <FormDialog
        action={saveSettingAction.bind(null, s.key, s.valueType, limitsOf(s), "global", null)}
        label={t("admin.actions.edit")}
        title={t("admin.platformSettings.editTitle", { key: s.key })}
        description={s.description}
        fields={[valueField(s, s.effective, i18n)]}
        reason="none"
        successMessage={t("admin.platformSettings.saved")}
      />
      {s.global ? (
        <ActionButton
          action={clearSettingAction.bind(null, s.key, "global", null)}
          label={t("admin.platformSettings.reset")}
          confirmTitle={t("admin.platformSettings.resetTitle", { key: s.key })}
          confirmBody={t("admin.platformSettings.resetBody", { value: show(s, s.defaultValue, i18n) })}
          reason="none"
          icon={<RotateCcw className="size-4" aria-hidden="true" />}
          successMessage={t("admin.platformSettings.saved")}
        />
      ) : null}
    </>
  );
}

// ───────────────────────── list ─────────────────────────

export function LiveSettingsList({ settings, i18n, params }: { settings: PlatformSetting[]; i18n: I18n; params: Params }) {
  const { t } = i18n;
  const groupName = (g: string) => t(`admin.platformSettings.group.${g}` as MessageKey) || humanize(g);
  const groups = [...new Set(settings.map((s) => s.group))].sort((a, b) => groupName(a).localeCompare(groupName(b)));
  const q = one(params.q).trim().toLowerCase();
  const group = one(params.group);
  const changedOnly = one(params.show) === "changed";
  const changed = (s: PlatformSetting) => s.global !== null || s.overrides.length > 0;
  const shown = settings.filter((s) =>
    (!group || group.split(",").includes(s.group)) && (!changedOnly || changed(s)) && (!q || s.key.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)),
  );
  const byGroup = groups.map((g) => [g, shown.filter((s) => s.group === g)] as const).filter(([, items]) => items.length > 0);

  return (
    <>
      {/* web Sprint 11: languages and their texts have their own page */}
      <PageHeader title={t("admin.settings.title")} description={t("admin.platformSettings.subtitle")} actions={<TextLink href="/admin/settings/languages">{t("admin.languages.title")}</TextLink>} />
      <FilterTabs
        pathname="/admin/settings"
        params={params}
        name="show"
        options={[
          { value: "", label: t("admin.common.all"), count: settings.length },
          { value: "changed", label: t("admin.platformSettings.changedOnly"), count: settings.filter(changed).length },
        ]}
      />
      <ListToolbar placeholder={t("admin.platformSettings.search")} filters={[{ name: "group", multiple: true, label: t("admin.platformSettings.allGroups"), options: groups.map((g) => ({ value: g, label: groupName(g) })) }]} />
      {byGroup.length === 0 ? (
        <Panel><EmptyState title={t("admin.platformSettings.nothingFound")} /></Panel>
      ) : (
        <div className="grid gap-5">
          {byGroup.map(([g, items]) => (
            <Panel key={g} title={groupName(g)} flush>
              <ul className="divide-y divide-border">
                {items.map((s) => (
                  <li key={s.key} className="flex flex-col gap-3 px-5 py-3.5 desktop:flex-row desktop:items-start desktop:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <TextLink href={`/admin/settings/${settingSlug(s.key)}`}><code className="text-small">{s.key}</code></TextLink>
                        {s.global ? <Badge tone="teal">{t("admin.platformSettings.changed")}</Badge> : null}
                        {s.overrides.length ? <Badge tone="neutral">{t("admin.platformSettings.ownValues", { count: String(s.overrides.length) })}</Badge> : null}
                        {s.superAdminOnly ? <Badge tone="warning">{t("admin.settings.superAdminOnly")}</Badge> : null}
                      </p>
                      <p className="mt-1 text-small text-ink-secondary">{s.description}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 desktop:items-end">
                      <p className="text-small font-semibold text-ink">{show(s, s.effective, i18n)}</p>
                      {s.global ? <p className="text-caption text-ink-subtle">{t("admin.platformSettings.defaultIs", { value: show(s, s.defaultValue, i18n) })}</p> : null}
                      <div className="flex flex-wrap gap-2">{platformActions(s, i18n)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}

// ───────────────────────── one setting ─────────────────────────

const SCOPE_LINK: Partial<Record<SettingScope, (id: string) => string>> = {
  host: (id) => `/admin/users/${id}`,
  listing: (id) => `/admin/listings/${id}`,
  category: () => "/admin/listing-categories",
};

export function LiveSettingPage({ setting: s, i18n }: { setting: PlatformSetting & { history: SettingChange[] }; i18n: I18n }) {
  const { t, language } = i18n;
  const when = (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—");
  const scopeLabel = (scope: SettingScope) => t(`admin.platformSettings.scope.${scope}` as MessageKey);
  const narrower = s.allowedScopes.filter((scope) => scope !== "global");
  const target = (scope: SettingScope, id: string | null, name: string | null) => {
    if (scope === "global") return scopeLabel("global");
    const label = `${scopeLabel(scope)} · ${name || id || "—"}`;
    const link = id ? SCOPE_LINK[scope]?.(id) : undefined;
    return link ? <TextLink href={link}>{label}</TextLink> : label;
  };

  return (
    <>
      <PageHeader
        back={{ href: "/admin/settings", label: t("admin.settings.title") }}
        title={<code>{s.key}</code>}
        description={s.description}
        actions={platformActions(s, i18n)}
      />
      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          <Panel title={t("admin.platformSettings.platformValue")}>
            <DetailList
              items={[
                { label: t("admin.platformSettings.inEffect"), value: <span className="text-h3">{show(s, s.effective, i18n)}</span> },
                { label: t("admin.platformSettings.default"), value: show(s, s.defaultValue, i18n) },
                { label: t("admin.platformSettings.changedBy"), value: s.global ? `${s.global.updatedBy?.displayName ?? "—"} · ${when(s.global.updatedAt)}` : t("admin.platformSettings.usingDefault") },
                { label: t("admin.platformSettings.canBeSetFor"), value: s.allowedScopes.map(scopeLabel).join(", ") },
                { label: t("admin.platformSettings.visibility"), value: [s.isPublic ? t("admin.platformSettings.public") : t("admin.platformSettings.staffOnly"), s.hostEditable ? t("admin.platformSettings.hostEditable") : null].filter(Boolean).join(" · ") },
              ]}
            />
            {s.superAdminOnly ? <p className="mt-4 rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.platformSettings.superAdminHelp")}</p> : null}
          </Panel>

          {narrower.length ? (
            <Panel
              title={t("admin.platformSettings.ownValuesTitle")}
              description={t("admin.platformSettings.ownValuesHelp")}
              actions={
                s.canEdit ? (
                  <FormDialog
                    action={saveOverrideAction.bind(null, s.key, s.valueType, limitsOf(s))}
                    label={t("admin.platformSettings.addOwnValue")}
                    title={t("admin.platformSettings.addOwnValueTitle", { key: s.key })}
                    fields={[
                      { name: "scopeType", label: t("admin.platformSettings.for"), type: "select", required: true, options: narrower.map((scope) => ({ value: scope, label: scopeLabel(scope) })), initial: narrower[0] },
                      { name: "scopeId", label: t("admin.platformSettings.scopeId"), type: "text", required: true, helper: t("admin.platformSettings.scopeIdHelp") },
                      valueField(s, s.effective, i18n),
                    ]}
                    reason="none"
                    successMessage={t("admin.platformSettings.saved")}
                  />
                ) : null
              }
              flush
            >
              {s.overrides.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.platformSettings.noOwnValues")}</p> : (
                <ul className="divide-y divide-border">
                  {s.overrides.map((o) => (
                    <li key={`${o.scopeType}-${o.scopeId}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-small">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{target(o.scopeType, o.scopeId, o.scopeName)}</p>
                        <p className="text-caption text-ink-subtle">{o.updatedBy?.displayName ?? "—"} · {when(o.updatedAt)}</p>
                      </div>
                      <span className="font-semibold">{show(s, o.value, i18n)}</span>
                      {s.canEdit ? (
                        <div className="flex gap-2">
                          <FormDialog
                            action={saveSettingAction.bind(null, s.key, s.valueType, limitsOf(s), o.scopeType, o.scopeId)}
                            label={t("admin.actions.edit")}
                            title={t("admin.platformSettings.editOwnTitle", { key: s.key, target: o.scopeName ?? o.scopeId })}
                            fields={[valueField(s, o.value, i18n)]}
                            reason="none"
                            variant="ghost"
                            successMessage={t("admin.platformSettings.saved")}
                          />
                          <ActionButton
                            action={clearSettingAction.bind(null, s.key, o.scopeType, o.scopeId)}
                            label={t("admin.platformSettings.remove")}
                            confirmTitle={t("admin.platformSettings.removeTitle", { target: o.scopeName ?? o.scopeId })}
                            confirmBody={t("admin.platformSettings.removeBody")}
                            reason="none"
                            variant="ghost"
                            successMessage={t("admin.platformSettings.saved")}
                          />
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ) : null}
        </div>

        <Panel title={t("admin.bookings.history")} flush>
          {s.history.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.platformSettings.noHistory")}</p> : (
            <ol className="divide-y divide-border">
              {s.history.map((h, index) => (
                <li key={`${h.at}-${index}`} className="grid gap-0.5 px-5 py-3 text-small">
                  <span className="font-semibold text-ink">{target(h.scopeType, h.scopeId, h.scopeName)}</span>
                  <span className="text-ink-secondary">
                    {h.action === "clear" ? t("admin.platformSettings.historyCleared", { value: show(s, h.before, i18n) }) : t("admin.platformSettings.historySet", { before: show(s, h.before, i18n), after: show(s, h.after, i18n) })}
                  </span>
                  <span className="text-caption text-ink-subtle">{h.by?.displayName ?? t("admin.bookings.role.system")} · {when(h.at)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}
