import type { Metadata } from "next";
import Link from "next/link";
import { HostPage, PageHeader } from "@/components/host/page";
import { SuggestionCard } from "@/components/host/suggestion-card";
import { Inbox } from "@/features/messages/components/inbox";
import { withSession } from "@/lib/auth/session";
import { getMessages } from "@/lib/api/message";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("messages.title") };
}

function first(value: string | string[] | undefined): string | null {
  const item = Array.isArray(value) ? value[0] : value;
  return typeof item === "string" ? item : null;
}

/** Handoff 06.1 Messages. */
export default async function MessagesPage({ searchParams }: PageProps<"/[lang]/host/messages">) {
  const params = await searchParams;
  const threadId = first(params.thread);
  const view = await withSession(() => getMessages(threadId));
  const { t } = await getI18n();

  return (
    <HostPage>
      <PageHeader title={t("messages.title")} subtitle={t("messages.subtitle")} />
      <SuggestionCard suggestion={view.assistant} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-border bg-surface px-4 py-2.5">
        <p className="text-body text-ink-secondary">{view.autoReply.text}</p>
        <Link href={view.autoReply.link.href} className="text-body font-semibold text-primary hover:text-primary-strong">
          {view.autoReply.link.label}
        </Link>
      </div>
      <Inbox
        key={view.thread?.id ?? "none"}
        threads={view.threads}
        thread={view.thread}
        showChat={threadId !== null}
        useDraft={first(params.draft) === "1"}
      />
    </HostPage>
  );
}
