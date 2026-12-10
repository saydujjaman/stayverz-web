/*
 * File: app/[lang]/admin/settings/page.tsx — platform settings (/admin/settings).
 *
 * Data: with Settings live (web Sprint 7) GET /v1/admin/settings — every setting by group, searchable, with the
 * value in effect and the ones staff changed (LiveSettingsList); a setting opens /admin/settings/:key. With sample
 * data the original sections, languages and translations. Needs settings.view.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { NoAccess, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { Badge } from "@/components/admin/badge";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { SettingsForm, TranslationRow, type SettingField } from "@/features/admin/components/settings-forms";
import { setDefaultLanguageAction, setLanguageEnabledAction } from "@/features/admin/actions";
import { adminApi, liveSettings } from "@/lib/api/admin";
import { LiveSettingsList } from "@/features/admin/components/live-settings";
import { staffWith } from "@/lib/auth/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { SettingsSection } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.settings") };
}

const SECTIONS: { section: Exclude<SettingsSection, "commission">; title: MessageKey; description: MessageKey; permission: AdminPermission; fields: SettingField[] }[] = [
  {
    section: "booking",
    title: "admin.settings.booking",
    description: "admin.settings.bookingHelp",
    permission: "settings.manage",
    fields: [
      { key: "minNights", label: "admin.settings.minNights", type: "number" },
      { key: "maxNights", label: "admin.settings.maxNights", type: "number" },
      { key: "advanceNoticeDays", label: "admin.settings.advanceNoticeDays", type: "number" },
      { key: "checkInTime", label: "admin.settings.checkInTime", type: "time" },
      { key: "checkOutTime", label: "admin.settings.checkOutTime", type: "time" },
      { key: "instantBookDefault", label: "admin.settings.instantBookDefault", type: "boolean" },
    ],
  },
  {
    section: "cancellation",
    title: "admin.settings.cancellation",
    description: "admin.settings.cancellationHelp",
    permission: "settings.manage",
    fields: [
      { key: "policy", label: "admin.settings.policy", type: "select", options: [{ value: "flexible", label: "admin.settings.policyFlexible" }, { value: "moderate", label: "admin.settings.policyModerate" }, { value: "strict", label: "admin.settings.policyStrict" }] },
      { key: "fullRefundHours", label: "admin.settings.fullRefundHours", type: "number" },
      { key: "partialRefundRate", label: "admin.settings.partialRefundRate", type: "percent" },
    ],
  },
  {
    section: "coupons",
    title: "admin.settings.coupons",
    description: "admin.settings.couponsHelp",
    permission: "settings.manage",
    fields: [
      { key: "maxDiscountRate", label: "admin.settings.maxDiscountRate", type: "percent" },
      { key: "defaultPerUserLimit", label: "admin.settings.defaultPerUserLimit", type: "number" },
      { key: "allowStacking", label: "admin.settings.allowStacking", type: "boolean" },
    ],
  },
  {
    section: "notifications",
    title: "admin.settings.notifications",
    description: "admin.settings.notificationsHelp",
    permission: "settings.manage",
    fields: [
      { key: "emailOnBooking", label: "admin.settings.emailOnBooking", type: "boolean" },
      { key: "smsOnBooking", label: "admin.settings.smsOnBooking", type: "boolean" },
      { key: "payoutAlerts", label: "admin.settings.payoutAlerts", type: "boolean" },
      { key: "adminDailyDigest", label: "admin.settings.adminDailyDigest", type: "boolean" },
    ],
  },
  {
    section: "blog",
    title: "admin.settings.blog",
    description: "admin.settings.blogHelp",
    permission: "settings.manage",
    fields: [
      { key: "postsPerPage", label: "admin.settings.postsPerPage", type: "number" },
      { key: "titleSuffix", label: "admin.settings.titleSuffix", type: "text" },
      { key: "defaultOgImage", label: "admin.settings.defaultOgImage", type: "text" },
      { key: "defaultRobotsIndex", label: "admin.settings.defaultRobotsIndex", type: "boolean" },
    ],
  },
  {
    section: "security",
    title: "admin.settings.security",
    description: "admin.settings.securityHelp",
    permission: "settings.critical",
    fields: [
      { key: "requireTwoFactor", label: "admin.settings.requireTwoFactor", type: "boolean" },
      { key: "sessionTimeoutMinutes", label: "admin.settings.sessionTimeoutMinutes", type: "number" },
      { key: "documentLinkMinutes", label: "admin.settings.documentLinkMinutes", type: "number" },
    ],
  },
];

async function SettingsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("settings.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // web Sprint 7: with Settings live, every platform setting from the Stayverz API
  const live = await liveSettings.list();
  if (live) return <LiveSettingsList settings={live} i18n={await getI18n()} params={params} />;
  const api = adminApi();
  const [{ t, format }, settings, languages] = await Promise.all([getI18n(), api.settings.get(), api.settings.languages()]);
  const critical = hasPermission(staff.permissions, "settings.critical");
  const requested = typeof params.translate === "string" ? params.translate : undefined;
  const translating = languages.find((row) => row.code === requested && row.code !== "en");
  const missing = translating ? (await api.settings.missingTranslations(translating.code)).slice(0, 40) : [];

  return (
    <>
      <PageHeader title={t("admin.settings.title")} description={t("admin.settings.subtitle")} />
      <div className="grid gap-5">
        <Panel title={t("admin.settings.commission")} description={t("admin.settings.commissionMoved")}>
          <p className="text-small text-ink-secondary">
            {t("admin.settings.commissionCurrent", { rate: format.percent(settings.commission.hostCommissionRate) })}{" "}
            <Link href="/admin/finance" className="font-semibold text-primary hover:underline">{t("admin.settings.openFinance")}</Link>
          </p>
        </Panel>

        {SECTIONS.map(({ section, title, description, permission, fields }) => (
          <Panel key={section} title={t(title)} description={t(description)} actions={permission === "settings.critical" ? <Badge tone="warning">{t("admin.settings.superAdminOnly")}</Badge> : null}>
            <SettingsForm section={section} initial={settings[section]} fields={fields} editable={hasPermission(staff.permissions, permission)} sensitive={permission === "settings.critical"} />
          </Panel>
        ))}

        <Panel title={t("admin.settings.theme")} description={t("branding.movedHelp")}>
          <TextLink href="/admin/branding">{t("branding.openBranding")}</TextLink>
        </Panel>

        <Panel title={t("admin.settings.languages")} description={t("admin.settings.languagesHelp")} flush>
          <ul className="divide-y divide-border">
            {languages.map((row) => (
              <li key={row.code} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    {row.label} <span className="font-normal text-ink-subtle">· {row.nativeLabel} · {row.code}</span>
                  </p>
                  <p className="text-caption text-ink-subtle">
                    {t("admin.settings.coverage", { percent: Math.round(row.coverage * 100) })} · {row.publicSeo ? t("admin.settings.publicSeoYes") : t("admin.settings.publicSeoNo")}
                  </p>
                </div>
                {row.isDefault ? <Badge tone="teal">{t("admin.settings.default")}</Badge> : null}
                <StatusBadge status={row.enabled ? "enabled" : "disabled"} />
                {row.code !== "en" ? (
                  <Link href={`/admin/settings?translate=${row.code}#translations`} className="text-small font-semibold text-primary hover:underline">{t("admin.settings.translate")}</Link>
                ) : null}
                {critical && !row.isDefault ? (
                  <ActionButton
                    action={setLanguageEnabledAction.bind(null, row.code, !row.enabled)}
                    label={row.enabled ? t("admin.actions.disable") : t("admin.actions.enable")}
                    confirmTitle={row.enabled ? t("admin.settings.disableLanguage", { name: row.label }) : t("admin.settings.enableLanguage", { name: row.label })}
                    confirmBody={row.publicSeo ? undefined : t("admin.settings.noSeoNote")}
                    reason="required"
                    variant="ghost"
                    successMessage={t("admin.actions.saved")}
                  />
                ) : null}
                {critical && row.enabled && !row.isDefault ? (
                  <ActionButton
                    action={setDefaultLanguageAction.bind(null, row.code)}
                    label={t("admin.settings.makeDefault")}
                    confirmTitle={t("admin.settings.makeDefaultTitle", { name: row.label })}
                    reason="required"
                    variant="ghost"
                    successMessage={t("admin.actions.saved")}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>

        <section id="translations" className="scroll-mt-24">
          <Panel title={translating ? t("admin.settings.translationsFor", { name: translating.label }) : t("admin.settings.translations")} description={t("admin.settings.translationsHelp")} flush>
            {!translating ? (
              <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.settings.pickLanguage")}</p>
            ) : missing.length === 0 ? (
              <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.settings.noMissing")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {missing.map((entry) => (
                  <TranslationRow key={entry.key} code={translating.code} entry={entry} />
                ))}
              </ul>
            )}
          </Panel>
        </section>
      </div>
    </>
  );
}

export default adminPage(SettingsPage);
