/*
 * File: app/[lang]/admin/support/conversations/[id]/page.tsx — one guest–host conversation.
 *
 * Data: with Conversations live (web Sprint 9) nothing is shown until the staff member gives a reason; then
 * POST /v1/admin/chat-desk/conversations/:id/open (the API logs the look with the reason) returns the people, the
 * booking, the messages and the guard log (LiveChatViewer). Reading needs chat.private (API chat.monitor). With sample
 * data the original viewer with flag / clear / archive.
 */
import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ActionButton } from "@/components/admin/action-button";
import { moderateConversationAction } from "@/features/admin/actions";
import { ConversationViewer } from "@/features/admin/components/support";
import { adminApi, isLiveArea } from "@/lib/api/admin";
import { LiveChatViewer } from "@/features/admin/components/live-chat-viewer";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.support.conversation") };
}

async function ConversationPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const { t } = await getI18n();
  // web Sprint 9: on the Stayverz API the chat stays locked until a reason is given (no names or text before that)
  if (isLiveArea("conversations")) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return <NotFoundPanel />;
    return (
      <>
        <PageHeader back={{ href: "/admin/support/conversations", label: t("admin.nav.conversations") }} title={t("admin.support.conversation")} description={t("admin.chatDesk.detailHelp")} />
        <LiveChatViewer conversationId={id} canRead={hasPermission(staff.permissions, "chat.private")} />
      </>
    );
  }
  // Metadata only: message bodies load after the logged access.
  const list = await adminApi().support.conversations({ page: 1, pageSize: 1000 });
  const conversation = list.items.find((item) => item.id === id);
  if (!conversation) return <NotFoundPanel />;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/support/conversations", label: t("admin.nav.conversations") }}
        title={`${conversation.hostName} ↔ ${conversation.guestName}`}
        description={<>{conversation.listingTitle} · <TextLink href={`/admin/users/${conversation.hostId}`}>{t("admin.common.host")}</TextLink> · <TextLink href={`/admin/users/${conversation.guestId}`}>{t("admin.common.guest")}</TextLink></>}
        actions={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={conversation.status} />
            {hasPermission(staff.permissions, "support.manage") ? (
              <>
                {conversation.status !== "flagged" ? <ActionButton action={moderateConversationAction.bind(null, id, "flagged")} label={t("admin.moderation.flagAction")} confirmTitle={t("admin.moderation.flagTitle")} reason="required" variant="secondary" successMessage={t("admin.actions.saved")} /> : null}
                {conversation.status !== "active" ? <ActionButton action={moderateConversationAction.bind(null, id, "active")} label={t("admin.moderation.clear")} confirmTitle={t("admin.moderation.clearTitle")} reason="required" variant="secondary" successMessage={t("admin.actions.saved")} /> : null}
                {conversation.status !== "archived" ? <ActionButton action={moderateConversationAction.bind(null, id, "archived")} label={t("admin.moderation.archive")} confirmTitle={t("admin.moderation.archiveTitle")} reason="optional" variant="ghost" successMessage={t("admin.actions.saved")} /> : null}
              </>
            ) : null}
          </span>
        }
      />
      {conversation.flags.length ? (
        <p className="mb-4 flex flex-wrap items-center gap-1.5 text-small text-ink-secondary">
          {t("admin.moderation.reasons")}:
          {conversation.flags.map((flag) => <span key={flag} className="rounded-[5px] bg-warning-tint px-1.5 py-0.5 text-caption font-medium text-warning">{t(`admin.moderation.flag.${flag}`)}</span>)}
        </p>
      ) : null}
      <ConversationViewer conversationId={id} canAccess={hasPermission(staff.permissions, "chat.private")} />
    </>
  );
}

export default adminPage(ConversationPage);
