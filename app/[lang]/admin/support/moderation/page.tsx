/*
 * File: app/[lang]/admin/support/moderation/page.tsx — the moderation queue (/admin/support/moderation).
 *
 * Data: with Conversations live (web Sprint 9) GET /v1/admin/chat-desk/moderation (messages the guard held: release or
 * remove) and, on the Muted tab, GET /v1/admin/chat-desk/restrictions (muted or warned members: unmute, block)
 * (LiveModeration). Web Sprint 10 adds the tabs Rules (GET /v1/admin/chat-desk/guard-rules), Blocked
 * (GET /v1/admin/chat-desk/blocked-senders) and Log (GET /v1/admin/chat-desk/guard-events); only the open tab's data
 * is fetched (the held counts are always fetched for the tab numbers). With sample data the original list of flagged conversations. Needs support.view; acting needs
 * support.manage (API chat.moderate).
 */
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { moderateConversationAction } from "@/features/admin/actions";
import { LiveUpdates } from "@/features/admin/components/live-updates";
import { adminApi, liveChat } from "@/lib/api/admin";
import { LiveModeration, moderationView } from "@/features/admin/components/live-chat";
import { formatDateTime, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { staffWith } from "@/lib/auth/admin";
import { MODERATION_FLAGS } from "@/lib/admin/moderation";
import { getI18n } from "@/lib/i18n/server";
import type { ConversationSummary } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.moderation") };
}

/** Moderation queue: conversations with policy flags. Shows reasons only; reading messages still needs a logged access. */
async function ModerationPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // web Sprint 9: with Conversations live, held messages and muted members from the Stayverz API
  const query = readListQuery(params);
  const view = moderationView(typeof params.view === "string" ? params.view : "");
  const filter = (name: string) => (typeof params[name] === "string" ? (params[name] as string) : undefined);
  const [held, restrictions, rules, blocks, log] = await Promise.all([
    // the held list pages only on its own tab; elsewhere it gives the tab counts
    liveChat.moderation({ page: view === "" ? query.page : 1, pageSize: view === "" ? query.pageSize : 1 }),
    view === "muted" ? liveChat.restrictions() : null,
    view === "rules" ? liveChat.guardRules() : null,
    view === "blocked" ? liveChat.blocks({ page: query.page, pageSize: query.pageSize, q: query.q, kind: filter("kind") }) : null,
    view === "log" ? liveChat.guardLog({ page: query.page, pageSize: query.pageSize, q: query.q, kind: filter("kind"), action: filter("action") }) : null,
  ]);
  if (held) return <LiveModeration i18n={await getI18n()} params={params} held={held} muted={restrictions} rules={rules} blocks={blocks} log={log} canManage={hasPermission(staff.permissions, "support.manage")} />;
  const [{ t, language }, page] = await Promise.all([getI18n(), adminApi().support.conversations(readListQuery(params, { status: "flagged" }))]);
  const canManage = hasPermission(staff.permissions, "support.manage");
  const columns: Column<ConversationSummary>[] = [
    { key: "who", header: t("admin.support.participants"), cell: (row) => `${row.hostName} ↔ ${row.guestName}` },
    { key: "listing", header: t("admin.support.conversation"), cell: (row) => row.listingTitle, desktopOnly: true },
    {
      key: "flags",
      header: t("admin.moderation.reasons"),
      cell: (row) =>
        row.flags.length ? (
          <span className="flex flex-wrap gap-1">
            {row.flags.map((flag) => <span key={flag} className="rounded-[5px] bg-warning-tint px-1.5 py-0.5 text-caption font-medium text-warning">{t(`admin.moderation.flag.${flag}`)}</span>)}
          </span>
        ) : (
          "—"
        ),
    },
    { key: "last", header: t("admin.support.lastMessage"), cell: (row) => formatDateTime(row.lastMessageAt, language.dateLocale), sort: "lastMessageAt", desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("admin.moderation.actions"),
            control: true,
            cell: (row: ConversationSummary) => (
              <span className="flex flex-wrap gap-1">
                {row.status !== "active" ? <ActionButton action={moderateConversationAction.bind(null, row.id, "active")} label={t("admin.moderation.clear")} confirmTitle={t("admin.moderation.clearTitle")} reason="required" variant="ghost" successMessage={t("admin.actions.saved")} /> : null}
                {row.status !== "archived" ? <ActionButton action={moderateConversationAction.bind(null, row.id, "archived")} label={t("admin.moderation.archive")} confirmTitle={t("admin.moderation.archiveTitle")} reason="optional" variant="ghost" successMessage={t("admin.actions.saved")} /> : null}
              </span>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      <PageHeader title={t("admin.moderation.title")} description={t("admin.moderation.subtitle")} actions={<LiveUpdates />} />
      <FilterTabs pathname="/admin/support/moderation" params={params} name="status" options={(["flagged", "active", "archived"] as const).map((value) => ({ value: value === "flagged" ? "" : value, label: t(`admin.status.${value}`) }))} />
      <ListToolbar
        placeholder={t("admin.support.searchConversations")}
        filters={[{ name: "type", multiple: true, label: t("admin.moderation.anyReason"), options: MODERATION_FLAGS.map((flag) => ({ value: flag, label: t(`admin.moderation.flag.${flag}`) })) }]}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/support/conversations/${row.id}`} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.moderation.empty")} />
    </>
  );
}

export default adminPage(ModerationPage);
