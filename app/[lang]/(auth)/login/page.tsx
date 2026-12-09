import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/shared/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { serverEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { LoginForm, type DemoLogin } from "@/features/auth/components/login-form";
import { getDemoAccounts, getDemoPassword } from "@/lib/api/auth";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.signInTitle"), robots: { index: false, follow: false } };
}

/** Demo sign-ins for the selector: null unless mock sign-in is on outside production. */
function readDemoLogin(): DemoLogin | null {
  const password = getDemoPassword();
  if (!password) return null;
  const accounts = getDemoAccounts();
  return accounts.length > 0 ? { accounts, password } : null;
}

export default async function LoginPage() {
  if (serverEnv.authConfigProblem) {
    throw new Error(serverEnv.authConfigProblem);
  }
  const demo = readDemoLogin();
  const { t } = await getI18n();

  return (
    <div className="flex min-h-dvh flex-col bg-surface-subtle">
      <header className="flex h-header items-center bg-surface px-4 sm:px-8">
        <Logo priority />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:py-16">
        <div className="w-full max-w-[420px] rounded-card border border-border bg-surface p-6 sm:p-8">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">{t("auth.welcomeBack")}</h1>
          <p className="mt-1.5 text-body text-ink-subtle">{t("auth.signInTo", { site: siteConfig.name })}</p>
          <div className="mt-6">
            <Suspense fallback={<Skeleton shape="block" className="h-60" />}>
              <LoginForm demo={demo} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
