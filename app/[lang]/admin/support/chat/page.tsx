import type { Metadata } from "next";
import { NoAccess, PageHeader, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { serverEnv } from "@/config/env";
import { ChatConsole } from "@/features/admin/components/chat-console";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.chat") };
}

async function ChatPage() {
  const { staff, allowed } = await staffWith("support.view");
  if (!allowed) return <NoAccess />;
  const canRead = hasPermission(staff.permissions, "chat.private");
  const [{ t }, inbox] = await Promise.all([getI18n(), adminApi().support.inbox({ filter: "all", withPreview: canRead })]);
  return (
    <>
      <PageHeader title={t("admin.nav.chat")} description={<>{t("admin.chat.subtitle")} <TextLink href="/admin/support/conversations">{t("admin.chat.tableView")}</TextLink></>} />
      <ChatConsole initial={inbox} canRead={canRead} canManage={hasPermission(staff.permissions, "support.manage")} isMock={serverEnv.dataSource === "mock"} />
    </>
  );
}

export default adminPage(ChatPage);
