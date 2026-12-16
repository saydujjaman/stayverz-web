/*
 * File: app/[lang]/admin/ai/page.tsx — the AI assistants page (/admin/ai, web Sprint 13).
 *
 * Why: staff set up how Stayverz's assistants answer: the Stayverz assistant (guests and hosts in the inbox), the
 * staff assistant (helps support staff) and the host help assistant (answers hosts from the help centre). They add
 * intents and FAQs, teach them from documents, approve example conversations and try them before switching on.
 *
 * Data: with AI live (config/live-areas.ts)
 *   no ?assistant                    GET /v1/admin/ai-desk                                  (LiveAiOverview)
 *   ?assistant=stayverz|staff|help   GET /v1/admin/ai-desk/:assistant                       (LiveAiAssistant)
 *     &tab=intents                   GET {prefix}/intents
 *     &tab=faqs                      GET {prefix}/faqs
 *     &tab=documents                 GET /v1/admin/ai-desk/:assistant/documents
 *     &tab=examples&status=…&page=…  GET /v1/admin/ai/examples?scope=stayverz (Stayverz assistant only)
 *     &tab=try                       a test chat; POST /v1/admin/ai-desk/:assistant/try from the browser
 * With sample data the page says AI setup needs the live API.
 * Needs ai.manage (API: ai.manage).
 */
import type { Metadata } from "next";
import { adminPage } from "@/components/admin/admin-page";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { AI_TABS, LiveAiAssistant, LiveAiOverview, type AiTab } from "@/features/admin/components/live-ai";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { liveAi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { isAssistant } from "@/services/stayverz/ai";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.aiDesk.title") };
}

const EXAMPLE_STATES = ["pending", "approved", "rejected"];

async function AiPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("ai.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const i18n = await getI18n();
  const assistant = typeof params.assistant === "string" ? params.assistant : "";

  // one assistant: its overview plus the data of the open tab only
  if (assistant) {
    if (!isAssistant(assistant)) return <NotFoundPanel />;
    const asked = typeof params.tab === "string" ? params.tab : "overview";
    const tab: AiTab = (AI_TABS as readonly string[]).includes(asked) && !(asked === "examples" && assistant !== "stayverz") ? (asked as AiTab) : "overview";
    const detail = await liveAi.assistant(assistant);
    if (detail) {
      const query = readListQuery(params);
      const status = typeof params.status === "string" && EXAMPLE_STATES.includes(params.status) ? params.status : undefined;
      const [intents, faqs, documents, examples] = await Promise.all([
        tab === "intents" ? liveAi.intents(assistant) : null,
        tab === "faqs" ? liveAi.faqs(assistant) : null,
        tab === "documents" ? liveAi.documents(assistant) : null,
        tab === "examples" ? liveAi.examples({ status, page: query.page, pageSize: query.pageSize }) : null,
      ]);
      return <LiveAiAssistant i18n={i18n} params={params} detail={detail} tab={tab} intents={intents} faqs={faqs} documents={documents} examples={examples} />;
    }
  } else {
    const data = await liveAi.overview();
    if (data) return <LiveAiOverview data={data} i18n={i18n} />;
  }

  // sample data: the assistants are set up on the live API only
  return (
    <>
      <PageHeader title={i18n.t("admin.aiDesk.title")} />
      <p className="text-small text-ink-secondary">{i18n.t("admin.aiDesk.sampleNote")}</p>
    </>
  );
}

export default adminPage(AiPage);
