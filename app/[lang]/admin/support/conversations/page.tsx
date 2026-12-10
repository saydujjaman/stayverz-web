/*
 * File: app/[lang]/admin/support/conversations/page.tsx — guest–host conversations (/admin/support/conversations).
 *
 * Data: with Conversations live (web Sprint 9) GET /v1/admin/chat-desk/conversations — tabs All / Bookings / Inquiries
 * / Flagged with counts, search by booking code, guest, host or listing; names, message counts and guard flags, never
 * the text (LiveConversations). With sample data the original list. Needs support.view.
 */
import type { Metadata } from "next";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { adminApi, liveChat } from "@/lib/api/admin";
import { chatFilters, LiveConversations } from "@/features/admin/components/live-chat";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { ConversationSummary } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.conversations") };
}

async function ConversationsPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // web Sprint 9: with Conversations live, the Stayverz API's list (?view= picks All / Bookings / Inquiries / Flagged)
  const query = readListQuery(params);
  const live = await liveChat.conversations({ page: query.page, pageSize: query.pageSize, q: query.q, ...chatFilters(typeof params.view === "string" ? params.view : "") });
  if (live) return <LiveConversations page={live} i18n={await getI18n()} params={params} />;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().support.conversations(readListQuery(params))]);
  const columns: Column<ConversationSummary>[] = [
    { key: "people", header: t("admin.support.participants"), cell: (row) => `${row.hostName} ↔ ${row.guestName}` },
    { key: "listing", header: t("admin.reservations.listing"), cell: (row) => row.listingTitle, desktopOnly: true },
    { key: "count", header: t("admin.support.messages"), cell: (row) => format.number(row.messageCount), align: "right", desktopOnly: true },
    { key: "last", header: t("admin.support.lastMessage"), cell: (row) => format.date(dayOf(row.lastMessageAt), "dayMonthYear"), sort: "lastMessageAt" },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.support.conversationsTitle")} description={t("admin.support.conversationsHelp")} />
      <FilterTabs pathname="/admin/support/conversations" params={params} name="status" options={[{ value: "", label: t("admin.common.all") }, ...(["active", "flagged", "archived"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]} />
      <ListToolbar placeholder={t("admin.support.searchConversations")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/support/conversations/${row.id}`} pathname="/admin/support/conversations" params={params} />
    </>
  );
}

export default adminPage(ConversationsPage);
