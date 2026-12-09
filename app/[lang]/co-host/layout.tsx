import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { BrandLoader } from "@/components/shared/brand-loader";
import { ROLE_LABEL } from "@/config/roles";
import { siteConfig } from "@/config/site";
import { getI18n } from "@/lib/i18n/server";
import { RoleGate } from "@/features/auth/components/role-gate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const role = t(ROLE_LABEL.co_host);
  return {
    title: { default: role, template: t("meta.roleTemplate", { site: siteConfig.name, role }) },
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<BrandLoader />}>
      <RoleGate role="co_host">{children}</RoleGate>
    </Suspense>
  );
}
