/*
 * File: app/[lang]/admin/settings/languages/page.tsx — languages and their texts (/admin/settings/languages, web Sprint 11).
 *
 * Why: translators see every language's progress against English and work through one language's texts; staff add,
 * switch on or off, change, make default or remove a language. This static route wins over /admin/settings/[key]
 * (setting keys always contain a dot, written "~" in the URL, so "languages" is never a setting).
 *
 * Data: with Languages live (config/live-areas.ts)
 *   no ?code   GET /v1/admin/i18n-desk/languages             (LiveLanguages)
 *   ?code=bn   GET /v1/admin/i18n-desk/bn/texts?state=…&namespace=…&q=…&page=…   (LiveLanguageTexts)
 * With sample data the languages and translations stay at the bottom of Settings, and this page points there.
 * Needs languages.manage (API: languages.manage); the same permission changes texts and languages.
 */
import type { Metadata } from "next";
import { adminPage } from "@/components/admin/admin-page";
import { NoAccess, NotFoundPanel, PageHeader, TextLink } from "@/components/admin/ui";
import { LiveLanguages, LiveLanguageTexts } from "@/features/admin/components/live-languages";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { liveLanguages } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.languages.title") };
}

const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const STATES = ["missing", "translated", "problems"];

async function LanguagesPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("languages.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const i18n = await getI18n();
  const code = typeof params.code === "string" ? params.code : "";

  // one language's texts
  if (code) {
    if (!LANG.test(code)) return <NotFoundPanel />;
    const query = readListQuery(params);
    const state = typeof params.state === "string" && STATES.includes(params.state) ? params.state : undefined;
    const namespace = typeof params.namespace === "string" && /^[a-z][a-z0-9_]{1,39}$/.test(params.namespace) ? params.namespace : undefined;
    const page = await liveLanguages.texts(code, { page: query.page, pageSize: query.pageSize, q: query.q, state, namespace });
    if (page) return <LiveLanguageTexts page={page} i18n={i18n} params={params} canManage />;
  } else {
    const data = await liveLanguages.list();
    if (data) return <LiveLanguages data={data} i18n={i18n} canManage />;
  }

  // sample data: the languages are part of the Settings page
  return (
    <>
      <PageHeader title={i18n.t("admin.languages.title")} />
      <p className="text-small text-ink-secondary">
        {i18n.t("admin.languages.sampleNote")} <TextLink href="/admin/settings">{i18n.t("admin.settings.title")}</TextLink>
      </p>
    </>
  );
}

export default adminPage(LanguagesPage);
