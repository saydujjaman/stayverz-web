import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { DetailList, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { actOnApprovalAction, closeApprovalAction, resubmitApprovalAction } from "@/features/admin/ops-actions";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { formatDateTime } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils/cn";
import type { ApprovalAction } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.approvals") };
}

async function ApprovalPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("approvals.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t, format, language }, request] = await Promise.all([getI18n(), adminOpsApi().approvals.get(id)]);
  if (!request) return <NotFoundPanel />;
  const step = request.steps[request.stepIndex];
  const mine = request.initiator.id === staff.id;
  const roleOk = step ? step.approverRole === "admin" || staff.role === "super_admin" : false;
  const actedBefore = request.history.some((entry) => entry.actor.id === staff.id && (entry.action === "approve" || entry.action === "recommend"));
  const canAct = hasPermission(staff.permissions, "approvals.act") && request.status === "pending" && !mine && roleOk && !actedBefore;
  const blockedReason = request.status !== "pending" ? null : mine ? t("admin.ops.ownRequest") : !roleOk ? t("admin.ops.needsSuperAdmin") : actedBefore ? t("admin.ops.alreadyActed") : null;
  const canClose = hasPermission(staff.permissions, "finance.manage") && request.status === "approved";
  const actionLabel: Record<ApprovalAction, string> = { recommend: t("admin.ops.action.recommend"), approve: t("admin.ops.action.approve"), send_back: t("admin.ops.action.send_back"), reject: t("admin.ops.action.reject") };
  return (
    <>
      <PageHeader
        back={{ href: "/admin/approvals", label: t("admin.nav.approvals") }}
        title={<span className="flex flex-wrap items-center gap-2">{request.code} · {request.title} <StatusBadge status={request.status} /></span>}
        description={t(`admin.ops.process.${request.process}`)}
      />
      <div className="grid gap-4 wide:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-4">
          <Panel title={t("admin.ops.details")}>
            <DetailList
              items={[
                { label: t("admin.common.amount"), value: format.money(request.amount) },
                { label: t("admin.ops.payee"), value: request.payee.name },
                { label: t("admin.ops.initiator"), value: request.initiator.name },
                { label: t("admin.common.date"), value: formatDateTime(request.createdAt, language.dateLocale) },
                ...(request.payment
                  ? [
                      { label: t("admin.ops.paymentReference"), value: `${t(`admin.method.${request.payment.method}`)} · ${request.payment.reference}` },
                      { label: t("admin.ops.recordedBy"), value: `${request.payment.recordedBy} · ${formatDateTime(request.payment.recordedAt, language.dateLocale)}` },
                    ]
                  : []),
              ]}
            />
            <p className="mt-4 rounded-tile bg-surface-subtle px-3 py-2 text-small text-ink-subtle">{t("admin.ops.noMoneyMoves")}</p>
          </Panel>
          <Panel title={t("admin.ops.history")}>
            <ol className="flex flex-col gap-3">
              {request.history.map((entry) => (
                <li key={entry.id} className="rounded-tile border border-border px-3 py-2.5">
                  <p className="text-small font-semibold text-ink">
                    {t(`admin.ops.event.${entry.action}`)} · {entry.actor.name}
                    {entry.stepName ? <span className="font-normal text-ink-subtle"> · {entry.stepName}</span> : null}
                  </p>
                  <p className="text-caption text-ink-subtle">{formatDateTime(entry.at, language.dateLocale)}</p>
                  {entry.comment ? <p className="mt-1 text-small text-ink-secondary">{entry.comment}</p> : null}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="flex flex-col gap-4">
          <Panel title={t("admin.ops.steps")}>
            <ol className="flex flex-col gap-2">
              {request.steps.map((item, index) => {
                const state = request.status === "rejected" && index === request.stepIndex ? "rejected" : index < request.stepIndex ? "done" : index === request.stepIndex && request.status === "pending" ? "now" : "next";
                return (
                  <li key={item.id} className={cn("flex items-start gap-3 rounded-tile px-3 py-2", state === "now" ? "bg-primary-tint" : "bg-surface-subtle")}>
                    <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-semibold", state === "done" ? "bg-success text-white" : state === "now" ? "bg-primary text-primary-foreground" : state === "rejected" ? "bg-danger text-white" : "bg-surface text-ink-subtle")}>{index + 1}</span>
                    <span>
                      <span className="block text-small font-semibold text-ink">{item.name}</span>
                      <span className="block text-caption text-ink-subtle">
                        {t(`admin.ops.approverRole.${item.approverRole}`)}
                        {item.minAmount > 0 ? ` · ${t("admin.ops.fromAmount", { amount: format.money(item.minAmount) })}` : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </Panel>
          <Panel title={t("admin.ops.actions")}>
            <div className="flex flex-col gap-2">
              {blockedReason ? <p className="text-small text-warning">{blockedReason}</p> : null}
              {canAct && step ? (
                <div className="flex flex-wrap gap-2">
                  {step.actions.map((action) => (
                    <ActionButton
                      key={action}
                      action={actOnApprovalAction.bind(null, request.id, action)}
                      label={actionLabel[action]}
                      confirmTitle={t("admin.ops.confirmAction", { action: actionLabel[action], code: request.code })}
                      confirmBody={t("admin.ops.commentVisible")}
                      reason={action === "approve" || action === "recommend" ? "optional" : "required"}
                      variant={action === "reject" ? "danger" : action === "approve" ? "primary" : "secondary"}
                      successMessage={t("admin.ops.actionSaved")}
                    />
                  ))}
                </div>
              ) : null}
              {request.status === "sent_back" && mine ? (
                <FormDialog
                  action={resubmitApprovalAction.bind(null, request.id)}
                  label={t("admin.ops.resubmit")}
                  title={t("admin.ops.resubmit")}
                  fields={[{ name: "amount", label: t("admin.ops.amountBdt"), type: "number", required: true, initial: String(request.amount) }]}
                  successMessage={t("admin.ops.actionSaved")}
                  variant="primary"
                />
              ) : null}
              {canClose ? (
                <FormDialog
                  action={closeApprovalAction.bind(null, request.id)}
                  label={t("admin.ops.recordPayment")}
                  title={t("admin.ops.recordPayment")}
                  description={t("admin.ops.recordPaymentHelp")}
                  reason="none"
                  variant="primary"
                  fields={[
                    { name: "method", label: t("admin.finance.account"), type: "select", required: true, options: (["bank", "bkash", "nagad"] as const).map((value) => ({ value, label: t(`admin.method.${value}`) })) },
                    { name: "reference", label: t("admin.ops.paymentReference"), type: "text", required: true },
                    { name: "note", label: t("admin.ops.paymentNote"), type: "textarea" },
                  ]}
                  successMessage={t("admin.ops.paymentRecorded")}
                />
              ) : null}
              {!canAct && !canClose && !(request.status === "sent_back" && mine) && !blockedReason ? <p className="text-small text-ink-subtle">{t("admin.ops.nothingToDo")}</p> : null}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default adminPage(ApprovalPage);
