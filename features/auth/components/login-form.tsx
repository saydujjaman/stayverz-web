"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROLE_LABEL } from "@/config/roles";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { Role } from "@/types/auth";
import { signIn, type SignInState } from "../actions";

const initialState: SignInState = { message: null, fieldErrors: {}, email: "" };

/**
 * Development demo sign-ins. The server page passes this only when mock sign-in
 * is on outside production (lib/api/auth getDemoPassword); otherwise it is null.
 */
export interface DemoLogin {
  accounts: { role: Role; email: string }[];
  password: string;
}

interface LoginFormProps {
  demo?: DemoLogin | null;
}

export function LoginForm({ demo = null }: LoginFormProps) {
  const searchParams = useSearchParams();
  const t = useT();
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  // why the sign-in page opened: session ended, two-step just turned on, or the two-step code page timed out
  const reason = state.message ? null : searchParams.get("reason");
  const notice =
    reason === "expired"
      ? t("auth.signInToContinue")
      : reason === "two_step_on"
        ? t("auth.twoStepOnSignInAgain")
        : reason === "two_step_expired"
          ? t("auth.twoStepExpired")
          : null;

  function chooseDemoAccount(role: Role, email: string) {
    if (!demo || !emailRef.current || !passwordRef.current) return;
    emailRef.current.value = email;
    passwordRef.current.value = demo.password;
    setSelectedRole(role);
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="next" value={searchParams.get("next") ?? ""} />
      {demo && demo.accounts.length > 0 ? (
        <fieldset className="rounded-control bg-warning-tint px-4 py-3">
          <legend className="sr-only">{t("auth.demoAccounts")}</legend>
          <p aria-hidden="true" className="text-small font-semibold text-warning">
            {t("auth.demoAccounts")}
          </p>
          <p className="mt-0.5 text-small text-warning">{t("auth.demoSelectHint")}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {demo.accounts.map((account) => {
              const selected = selectedRole === account.role;
              return (
                <button
                  key={account.role}
                  type="button"
                  aria-pressed={selected}
                  title={account.email}
                  onClick={() => chooseDemoAccount(account.role, account.email)}
                  className={cn(
                    "inline-flex h-9 items-center rounded-control border px-3 text-button-sm transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint",
                    selected
                      ? "border-ink bg-ink text-white"
                      : "border-border bg-surface text-ink hover:bg-surface-subtle active:bg-border",
                  )}
                >
                  {t(ROLE_LABEL[account.role])}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-control bg-surface-subtle px-4 py-3 text-small text-ink-secondary">
          {notice}
        </p>
      ) : null}
      {state.message ? (
        <p role="alert" className="rounded-control bg-danger-tint px-4 py-3 text-small font-medium text-danger">
          {state.message}
        </p>
      ) : null}
      <Input
        ref={emailRef}
        label={t("auth.email")}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        defaultValue={state.email}
        error={state.fieldErrors.email}
        onChange={() => setSelectedRole(null)}
        required
      />
      <Input
        ref={passwordRef}
        label={t("auth.password")}
        name="password"
        type="password"
        autoComplete="current-password"
        error={state.fieldErrors.password}
        required
      />
      <Button type="submit" fullWidth loading={pending}>
        {t("auth.signIn")}
      </Button>
    </form>
  );
}
