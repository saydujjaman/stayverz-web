/*
 * File: app/[lang]/admin/support/[id]/page.tsx — one support case (/admin/support/:id).
 *
 * Data: with Support live (web Sprint 8) GET /v1/admin/support/desk/:id — the conversation, notes, the member and
 * booking, with reply / note / take / hand over / status (LiveSupportCase); with sample data the original ticket
 * workspace. Needs support.view; acting needs support.manage (API: inbox.reply).
 */
import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ROLE_LABEL } from "@/config/roles";
import { TicketWorkspace } from "@/features/admin/components/support";
import { adminApi, isLiveArea, liveSupport } from "@/lib/api/admin";
import { LiveSupportCase } from "@/features/admin/components/live-support";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.support.ticket") };
}

async function TicketPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  // web Sprint 8: one case from the Stayverz API
  if (isLiveArea("support")) {
    const [i18n, item] = await Promise.all([getI18n(), /^[0-9a-f-]{36}$/i.test(id) ? liveSupport.case(id) : null]);
    return item ? <LiveSupportCase item={item} i18n={i18n} me={staff.id} canManage={hasPermission(staff.permissions, "support.manage")} /> : <NotFoundPanel />;
  }
  const [{ t }, ticket] = await Promise.all([getI18n(), adminApi().support.ticket(id)]);
  if (!ticket) return <NotFoundPanel />;
  const members = hasPermission(staff.permissions, "admins.manage") ? await adminApi().admins.list() : [{ id: staff.id, name: staff.name, status: "active" as const }];
  const { messages, notes, ...summary } = ticket;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/support", label: t("admin.nav.tickets") }}
        title={ticket.subject}
        description={
          <>
            {ticket.number} · <TextLink href={`/admin/users/${ticket.requesterId}`}>{ticket.requesterName}</TextLink> ({t(ROLE_LABEL[ticket.requesterRole])})
            {ticket.reservationCode ? <> · {ticket.reservationCode}</> : null}
          </>
        }
        actions={<StatusBadge status={ticket.status} />}
      />
      <TicketWorkspace ticket={summary} messages={messages} notes={notes} staff={members.filter((member) => member.status === "active").map((member) => ({ id: member.id, name: member.name }))} canManage={hasPermission(staff.permissions, "support.manage")} />
    </>
  );
}

export default adminPage(TicketPage);
