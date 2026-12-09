import type { Metadata } from "next";
import { ComingSoon } from "@/features/roles/components/coming-soon";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("comingSoon.dashboard") };
}

export default function DashboardPage() {
  return <ComingSoon role="co_host" />;
}
