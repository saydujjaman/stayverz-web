import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AiAssistProvider } from "@/components/admin/ai-assist";
import { AdminShell } from "@/components/admin/admin-shell";
import { ToastProvider } from "@/components/ui/toast";
import { siteConfig } from "@/config/site";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const name = t("admin.consoleName");
  return {
    title: { default: name, template: t("meta.roleTemplate", { site: siteConfig.name, role: t("roles.admin") }) },
    robots: { index: false, follow: false, nocache: true },
  };
}

/**
 * Admin and Super Admin share this console; permissions decide what each sees (lib/auth/admin.ts).
 * The shell renders the page slot straight away and streams the staff-dependent chrome behind
 * its own boundaries, so the session, role and 2FA checks never hold the slot (components/admin/admin-shell.tsx).
 * Web Sprint 14: AiAssistProvider asks once whether the AI icon may show on text boxes (components/admin/ai-assist.tsx).
 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AiAssistProvider>
        <AdminShell>{children}</AdminShell>
      </AiAssistProvider>
    </ToastProvider>
  );
}
