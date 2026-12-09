"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { CommissionSettings } from "@/types/admin";
import { setCommissionAction } from "../actions";

const pct = (rate: number) => String(Math.round(rate * 1000) / 10);

/** Commission and fee rates. A financial change: needs a reason and is logged as sensitive. */
export function CommissionForm({ initial, editable }: { initial: CommissionSettings; editable: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState({ host: pct(initial.hostCommissionRate), guest: pct(initial.guestServiceFeeRate), cancel: pct(initial.cancellationChargeRate), delay: String(initial.payoutDelayDays) });
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors } = useAction(setCommissionAction);
  const change = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) => setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(
          { hostCommissionRate: Number(values.host) / 100, guestServiceFeeRate: Number(values.guest) / 100, cancellationChargeRate: Number(values.cancel) / 100, payoutDelayDays: Number(values.delay) },
          reason,
        );
        if (outcome.ok) {
          setReason("");
          notify({ tone: "success", message: t("admin.finance.commissionSaved") });
          router.refresh();
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t("admin.finance.hostCommission")} type="number" step="0.1" min={0} max={50} value={values.host} onChange={change("host")} disabled={!editable} error={fieldErrors.hostCommissionRate} helper={t("admin.finance.percentHelp")} />
        <Input label={t("admin.finance.guestServiceFee")} type="number" step="0.1" min={0} max={50} value={values.guest} onChange={change("guest")} disabled={!editable} error={fieldErrors.guestServiceFeeRate} helper={t("admin.finance.percentHelp")} />
        <Input label={t("admin.finance.cancellationCharge")} type="number" step="0.1" min={0} max={100} value={values.cancel} onChange={change("cancel")} disabled={!editable} error={fieldErrors.cancellationChargeRate} helper={t("admin.finance.percentHelp")} />
        <Input label={t("admin.finance.payoutDelay")} type="number" min={0} max={30} value={values.delay} onChange={change("delay")} disabled={!editable} error={fieldErrors.payoutDelayDays} helper={t("admin.finance.payoutDelayHelp")} />
      </div>
      {editable ? (
        <>
          <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} helper={t("admin.actions.reasonHelp")} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
          <div>
            <Button type="submit" loading={pending} disabled={reason.trim().length < 5}>
              {t("admin.actions.saveChanges")}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-small text-ink-subtle">{t("admin.finance.commissionReadOnly")}</p>
      )}
    </form>
  );
}
