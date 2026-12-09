import type { Metadata } from "next";
import { HostPage, PageHeader, Section, TextLink } from "@/components/host/page";
import { SuggestionCard } from "@/components/host/suggestion-card";
import { ViewRows, ViewStats } from "@/components/host/view-rows";
import { withSession } from "@/lib/auth/session";
import { getDashboard } from "@/lib/api/dashboard";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("today.title") };
}

export default async function TodayPage() {
  const today = await withSession(() => getDashboard());

  return (
    <HostPage>
      <PageHeader title={today.title} subtitle={today.summary} />
      <SuggestionCard suggestion={today.assistant} />
      {today.sections.map((section, index) =>
        section.kind === "rows" ? (
          <Section
            key={section.title}
            title={section.title}
            action={section.action ? <TextLink href={section.action.href}>{section.action.label}</TextLink> : undefined}
          >
            <ViewRows rows={section.rows} />
          </Section>
        ) : section.title ? (
          <Section key={section.title} title={section.title}>
            <ViewStats stats={section.stats} />
          </Section>
        ) : (
          <div key={`stats-${index}`} className="mt-6">
            <ViewStats stats={section.stats} />
          </div>
        ),
      )}
    </HostPage>
  );
}
