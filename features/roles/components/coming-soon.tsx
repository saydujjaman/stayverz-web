import { Clock3 } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { ROLE_HOME, ROLE_LABEL } from "@/config/roles";
import { siteConfig } from "@/config/site";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { requireRole } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { Role } from "@/types/auth";

const MESSAGES: Record<Exclude<Role, "host">, MessageKey> = {
  co_host: "comingSoon.co_host",
  guest: "comingSoon.guest",
  admin: "comingSoon.admin",
  super_admin: "comingSoon.super_admin",
};

/** Placeholder home for a role whose dashboard is not built yet. */
export async function ComingSoon({ role }: { role: Exclude<Role, "host"> }) {
  const user = await requireRole(role);
  const { t } = await getI18n();
  const roleName = t(ROLE_LABEL[role]);
  return (
    <div className="flex min-h-dvh flex-col bg-surface-subtle">
      <header className="flex h-header items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-8">
        <Logo href={ROLE_HOME[role]} priority />
        <SignOutButton variant="ghost" className="hidden sm:block" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
        <section className="w-full max-w-[480px] rounded-card border border-border bg-surface p-6 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-tint text-primary" aria-hidden="true">
            <Clock3 className="size-6" />
          </span>
          <p className="mt-6 inline-flex rounded-full bg-teal-tint px-3 py-1 text-small font-semibold text-teal-strong">{roleName}</p>
          <h1 className="mt-3 text-[26px] font-semibold leading-8 tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9">{t("comingSoon.title")}</h1>
          <p className="mt-3 text-body text-ink-subtle">{`${t("comingSoon.intro", { site: siteConfig.name, role: roleName })} ${t(MESSAGES[role])}`}</p>
          <p className="mt-6 text-small text-ink-subtle">
            {t("comingSoon.signedInAs")} <span className="font-medium text-ink-secondary">{user.email}</span>
          </p>
          <SignOutButton variant="primary" className="mt-6" />
        </section>
      </main>
    </div>
  );
}
