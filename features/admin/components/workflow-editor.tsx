"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toggle } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { ApprovalAction, ApprovalProcess, ApprovalStep } from "@/types/admin-ops";
import { saveApprovalProcessAction } from "../ops-actions";

const ACTIONS: ApprovalAction[] = ["recommend", "approve", "send_back", "reject"];

/** One approval workflow: its steps, the role for each step, allowed actions and amount thresholds (APR-02). */
export function WorkflowEditor({ process, editable }: { process: ApprovalProcess; editable: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [enabled, setEnabled] = useState(process.enabled);
  const [steps, setSteps] = useState<ApprovalStep[]>(process.steps);
  const [reason, setReason] = useState("");
  const { run, pending, error } = useAction(saveApprovalProcessAction);
  const change = (index: number, patch: Partial<ApprovalStep>) => setSteps((current) => current.map((step, at) => (at === index ? { ...step, ...patch } : step)));
  const save = async () => {
    const outcome = await run({ id: process.id, enabled, steps }, reason);
    if (outcome.ok) {
      setReason("");
      notify({ tone: "success", message: t("admin.ops.workflowSaved") });
      router.refresh();
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <Toggle label={t("admin.ops.workflowEnabled")} checked={enabled} onChange={setEnabled} disabled={!editable} />
      {steps.map((step, index) => (
        <fieldset key={step.id} className="grid gap-2 rounded-tile border border-border p-3 desktop:grid-cols-[1.4fr_1fr_0.8fr_auto]" disabled={!editable}>
          <legend className="sr-only">{t("admin.ops.stepNumber", { number: String(index + 1) })}</legend>
          <input aria-label={t("admin.ops.stepName")} value={step.name} onChange={(event) => change(index, { name: event.target.value })} className={controlClasses(false)} maxLength={80} />
          <select aria-label={t("admin.ops.approver")} value={step.approverRole} onChange={(event) => change(index, { approverRole: event.target.value === "super_admin" ? "super_admin" : "admin" })} className={controlClasses(false)}>
            <option value="admin">{t("admin.ops.approverRole.admin")}</option>
            <option value="super_admin">{t("admin.ops.approverRole.super_admin")}</option>
          </select>
          <input aria-label={t("admin.ops.minAmount")} type="number" min={0} value={step.minAmount} onChange={(event) => change(index, { minAmount: Number(event.target.value) })} className={controlClasses(false)} />
          <Button variant="secondary" size="sm" aria-label={t("admin.actions.delete")} onClick={() => setSteps((current) => current.filter((_, at) => at !== index))} disabled={steps.length === 1} leadingIcon={<Trash2 className="size-4" aria-hidden="true" />}>
            {t("admin.actions.delete")}
          </Button>
          <div className="flex flex-wrap gap-x-4 gap-y-1 desktop:col-span-4">
            {ACTIONS.map((action) => (
              <label key={action} className="inline-flex items-center gap-2 text-small text-ink">
                <input type="checkbox" className="size-4" checked={step.actions.includes(action)} onChange={() => change(index, { actions: step.actions.includes(action) ? step.actions.filter((item) => item !== action) : [...step.actions, action] })} />
                {t(`admin.ops.action.${action}`)}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {editable ? (
        <>
          <div>
            <Button variant="secondary" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setSteps((current) => [...current, { id: `step_${Date.now().toString(36)}`, name: "", approverRole: "admin", minAmount: 0, actions: ["approve", "send_back", "reject"] }])} disabled={steps.length >= 6}>
              {t("admin.ops.addStep")}
            </Button>
          </div>
          <input aria-label={t("admin.actions.reasonRequired")} placeholder={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} className={controlClasses(false)} maxLength={500} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
          <div>
            <Button onClick={save} loading={pending} disabled={reason.trim().length < 5}>
              {t("admin.actions.saveChanges")}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
