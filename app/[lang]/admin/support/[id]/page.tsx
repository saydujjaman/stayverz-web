import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ROLE_LABEL } from "@/config/roles";
import { TicketWorkspace } from "@/features/admin/components/support";
import { adminApi } from "@/lib/api/admin";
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
