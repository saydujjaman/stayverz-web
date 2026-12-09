"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/lib/i18n/client";
import { disableTwoFactorAction, regenerateRecoveryCodesAction, verifyTwoFactorAction } from "../two-factor-actions";

/** Recovery codes, shown once. */
function RecoveryCodes({ codes }: { codes: string[] }) {
  const t = useT();
  return (
    <div className="grid gap-3">
      <p className="text-small font-semibold text-ink">{t("admin.twoFactor.recoveryTitle")}</p>
      <p className="text-small text-ink-secondary">{t("admin.twoFactor.recoveryHelp")}</p>
      <ul className="grid grid-cols-2 gap-2 rounded-control bg-surface-subtle p-3 font-mono text-body text-ink">
        {codes.map((code) => <li key={code} className="select-all">{code}</li>)}
      </ul>
      <Button variant="secondary" size="sm" onClick={() => void navigator.clipboard?.writeText(codes.join("\n"))}>{t("admin.twoFactor.copyCodes")}</Button>
    </div>
  );
}

/** Six-digit authenticator code (or a recovery code); on success the console opens. */
export function TwoFactorForm({ next, enrolled }: { next: string; enrolled: boolean }) {
  const t = useT();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const go = () => {
    router.replace(next);
    router.refresh();
  };
  if (codes) {
    return (
      <div className="grid gap-4">
        <RecoveryCodes codes={codes} />
        <Button onClick={go}>{t("admin.twoFactor.savedCodes")}</Button>
      </div>
    );
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const outcome = await verifyTwoFactorAction(code);
        if (outcome.ok) {
          if (outcome.data.recoveryCodes.length > 0) {
            setPending(false);
            setCodes(outcome.data.recoveryCodes);
          } else go();
          return;
        }
        setPending(false);
        setCode("");
        setError(outcome.message);
      }}
    >
      <Input
        label={t(useRecovery ? "admin.twoFactor.recoveryLabel" : "admin.twoFactor.codeLabel")}
        value={code}
        onChange={(event) => setCode(useRecovery ? event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9) : event.target.value.replace(/[^\d]/g, "").slice(0, 6))}
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoFocus
        maxLength={useRecovery ? 9 : 6}
        error={error ?? undefined}
        className="[&_input]:text-center [&_input]:font-mono [&_input]:text-[20px] [&_input]:tracking-[0.3em]"
      />
      <Button type="submit" loading={pending} disabled={useRecovery ? code.replace("-", "").length !== 8 : code.length !== 6}>{t("admin.twoFactor.verify")}</Button>
      {enrolled ? (
        <button
          type="button"
          className="text-small font-medium text-primary-strong underline"
          onClick={() => {
            setUseRecovery(!useRecovery);
            setCode("");
            setError(null);
          }}
        >
          {t(useRecovery ? "admin.twoFactor.useApp" : "admin.twoFactor.useRecovery")}
        </button>
      ) : null}
    </form>
  );
}

/** Own security page: new recovery codes, or turn 2FA off when the platform allows it. */
export function TwoFactorManager({ canDisable }: { canDisable: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"codes" | "disable" | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  if (codes) return <RecoveryCodes codes={codes} />;
  return (
    <div className="grid gap-3">
      <Input label={t("admin.twoFactor.codeLabel")} value={code} onChange={(event) => setCode(event.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} error={error ?? undefined} helper={t("admin.twoFactor.confirmHelp")} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          loading={pending === "codes"}
          disabled={code.length !== 6 || pending !== null}
          onClick={async () => {
            setPending("codes");
            const outcome = await regenerateRecoveryCodesAction(code);
            setPending(null);
            setCode("");
            if (outcome.ok) setCodes(outcome.data.recoveryCodes);
            else setError(outcome.message);
          }}
        >
          {t("admin.twoFactor.newCodes")}
        </Button>
        {canDisable ? (
          <Button
            variant="danger"
            loading={pending === "disable"}
            disabled={code.length !== 6 || pending !== null}
            onClick={async () => {
              setPending("disable");
              const outcome = await disableTwoFactorAction(code);
              setPending(null);
              setCode("");
              if (outcome.ok) {
                notify({ tone: "success", message: t("admin.twoFactor.disabled") });
                router.refresh();
              } else setError(outcome.message);
            }}
          >
            {t("admin.twoFactor.turnOff")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
