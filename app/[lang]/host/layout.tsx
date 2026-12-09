import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui/toast";
import { siteConfig } from "@/config/site";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t("meta.hosting"), template: t("meta.hostingTemplate", { site: siteConfig.name }) },
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function HostLayout({ children }: LayoutProps<"/[lang]/host">) {
  return <ToastProvider>{children}</ToastProvider>;
}
