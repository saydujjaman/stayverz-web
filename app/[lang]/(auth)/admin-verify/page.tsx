/*
 * File: app/[lang]/(auth)/admin-verify/page.tsx — the two-step sign-in page (/admin-verify).
 *
 * Why: staff confirm an authenticator code before the admin console opens (SRS ADM-14). It covers:
 *   1. finishing a sign-in: the password was right and two-step is on (a pending sign-in cookie exists, no
 *      session yet) → code or recovery code → POST /v1/auth/mfa/verify → the console opens;
 *   2. turning two-step on: a signed-in staff member who must use it (or chose ?setup=1) scans the secret,
 *      enters the first code (POST /v1/me/mfa/totp/setup, /totp/confirm), saves the recovery codes and, with
 *      the Stayverz API, signs in again so the new session carries the two-step mark (/session/reauth);
 *   3. sample data: the older flow with a demo code.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandLoader } from "@/components/shared/brand-loader";
import { Logo } from "@/components/shared/logo";
import { ADMIN_HOME } from "@/config/admin-navigation";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { TwoFactorForm } from "@/features/admin/components/two-factor-form";
import { REAUTH_PATH } from "@/config/session";
import { cancelSignInAction } from "@/features/auth/actions";
import { adminApi, isAllSampleData, isLiveArea } from "@/lib/api/admin";
import { staffSession } from "@/lib/auth/admin";
import { getSessionUser } from "@/lib/auth/session";
import { readPendingTwoStep } from "@/lib/auth/two-step";
import { formatDateTime } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { mockTwoFactorCode } from "@/services/mock/admin";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.twoFactor.title"), robots: { index: false, follow: false } };
}

/** ADM-14: staff confirm an authenticator code before the admin console opens. */
export default function AdminVerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<BrandLoader />}>
      <TwoFactorScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function TwoFactorScreen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // 1. a sign-in waiting for its code (no session yet)
  const pending = await readPendingTwoStep();
  if (pending && !(await getSessionUser())) return <SignInCodeScreen email={pending.email} />;

  const { user, sessionKey, status } = await staffSession();
  // `?setup=1`: an admin turning 2FA on by choice from their security page.
  const setup = (await searchParams).setup === "1" && !status.enrolled;
  if (!setup && (!status.required || status.verified)) redirect(ADMIN_HOME);
  const [{ t, language }, enrollment] = await Promise.all([getI18n(), status.enrolled ? null : adminApi().twoFactor.enroll(user, sessionKey)]);
  const demoCode = isAllSampleData() ? mockTwoFactorCode(user.id) : null;
  // with the Stayverz API, a new set-up ends with a fresh sign-in (the code is checked at sign-in)
  const afterCodes = enrollment && isLiveArea("adminAccess") ? REAUTH_PATH : undefined;
  return (
    <div className="flex min-h-dvh flex-col bg-surface-subtle">
      <header className="flex h-header items-center justify-between bg-surface px-4 sm:px-8">
        <Logo priority />
        <SignOutButton variant="ghost" />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:py-16">
        <div className="w-full max-w-[440px] rounded-card border border-border bg-surface p-6 sm:p-8">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">{t(enrollment ? "admin.twoFactor.setupTitle" : "admin.twoFactor.title")}</h1>
          <p className="mt-1.5 text-body text-ink-subtle">{t(enrollment ? "admin.twoFactor.setupBody" : "admin.twoFactor.body", { email: user.email })}</p>
          {enrollment ? (
            <ol className="mt-5 grid gap-3 text-small text-ink-secondary">
              <li>{t("admin.twoFactor.step1")}</li>
              <li>
                {t("admin.twoFactor.step2")}
                <span className="mt-1.5 block select-all break-all rounded-control bg-surface-subtle px-3 py-2 font-mono text-body tracking-[0.08em] text-ink">{enrollment.secret.match(/.{1,4}/g)?.join(" ")}</span>
                <a href={enrollment.otpauthUri} className="mt-1.5 inline-block font-medium text-primary-strong underline">{t("admin.twoFactor.openApp")}</a>
              </li>
              <li>{t("admin.twoFactor.step3")}</li>
            </ol>
          ) : null}
          {status.lockedUntil ? (
            <p role="alert" className="mt-5 rounded-control bg-danger-tint px-4 py-3 text-small text-danger">{t("admin.twoFactor.lockedUntil", { when: formatDateTime(status.lockedUntil, language.dateLocale) })}</p>
          ) : null}
          {demoCode ? (
            <p className="mt-5 rounded-control bg-warning-tint px-4 py-3 text-small text-warning">{t("admin.twoFactor.demoCode", { code: demoCode })}</p>
          ) : null}
          <div className="mt-6">
            <TwoFactorForm next={setup ? "/admin/security" : ADMIN_HOME} enrolled={status.enrolled} afterCodes={afterCodes} />
          </div>
          <p className="mt-5 text-caption text-ink-subtle">{t("admin.twoFactor.lostDevice")}</p>
        </div>
      </main>
    </div>
  );
}

/** Step two of signing in: the code from the authenticator app, or a recovery code. */
async function SignInCodeScreen({ email }: { email: string }) {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-dvh flex-col bg-surface-subtle">
      <header className="flex h-header items-center justify-between bg-surface px-4 sm:px-8">
        <Logo priority />
        <form action={cancelSignInAction}>
          <button type="submit" className="text-small font-medium text-ink-secondary underline">{t("admin.twoFactor.otherAccount")}</button>
        </form>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:py-16">
        <div className="w-full max-w-[440px] rounded-card border border-border bg-surface p-6 sm:p-8">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">{t("admin.twoFactor.title")}</h1>
          <p className="mt-1.5 text-body text-ink-subtle">{t("admin.twoFactor.body", { email })}</p>
          <div className="mt-6">
            <TwoFactorForm next={ADMIN_HOME} enrolled mode="sign-in" />
          </div>
          <p className="mt-5 text-caption text-ink-subtle">{t("admin.twoFactor.lostDevice")}</p>
        </div>
      </main>
    </div>
  );
}
