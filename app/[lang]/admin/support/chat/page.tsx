/*
 * File: app/[lang]/admin/support/chat/page.tsx — the Stayverz inbox (/admin/support/chat).
 *
 * Data: with Conversations live (web Sprint 9) GET /v1/admin/chat-desk/inbox (threads from SMS, WhatsApp, Messenger,
 * email and the web chat: tabs Open / Waiting / Closed / All, channel, search) and, for ?thread=, GET
 * /v1/admin/inbox/:id/messages with answer, close / reopen and take over / hand back (LiveInbox). With sample data the
 * original chat console. Needs support.view; acting needs support.manage (API inbox.reply).
 */
import type { Metadata } from "next";
import { NoAccess, PageHeader, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ChatConsole } from "@/features/admin/components/chat-console";
import { adminApi, isMockData, liveChat } from "@/lib/api/admin";
import { inboxFilters, LiveInbox } from "@/features/admin/components/live-chat";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.chat") };
}

async function ChatPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  // web Sprint 9: with Conversations live, the Stayverz API's inbox and the picked thread (?thread=)
  const params = await searchParams;
  const query = readListQuery(params);
  const channel = typeof params.channel === "string" ? params.channel : undefined;
  const threadId = typeof params.thread === "string" && /^[0-9a-f-]{36}$/i.test(params.thread) ? params.thread : null;
  const [livePage, liveThread] = await Promise.all([
    liveChat.inbox({ page: query.page, pageSize: query.pageSize, q: query.q, channel, ...inboxFilters(typeof params.view === "string" ? params.view : "") }),
    // a thread that no longer exists just shows the list
    threadId ? (liveChat.thread(threadId)?.catch(() => null) ?? null) : null,
  ]);
  if (livePage) {
    const thread = threadId && liveThread ? { id: threadId, row: livePage.items.find((r) => r.id === threadId) ?? null, messages: liveThread.messages, contact: liveThread.contact } : null;
    return <LiveInbox page={livePage} i18n={await getI18n()} params={params} thread={thread} canManage={hasPermission(staff.permissions, "support.manage")} />;
  }
  const canRead = hasPermission(staff.permissions, "chat.private");
  const [{ t }, inbox] = await Promise.all([getI18n(), adminApi().support.inbox({ filter: "all", withPreview: canRead })]);
  return (
    <>
      <PageHeader title={t("admin.nav.chat")} description={<>{t("admin.chat.subtitle")} <TextLink href="/admin/support/conversations">{t("admin.chat.tableView")}</TextLink></>} />
      <ChatConsole initial={inbox} canRead={canRead} canManage={hasPermission(staff.permissions, "support.manage")} isMock={isMockData()} />
    </>
  );
}

export default adminPage(ChatPage);
