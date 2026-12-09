import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { DetailList, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { addClaimNoteAction, closeClaimAction, decideClaimAction, escalateClaimAction } from "@/features/admin/ops-actions";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { formatDateTime } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.resolution") };
}

async function ClaimPage({ params }: DetailPageProps) {
  const { allowed } = await staffWith("resolution.manage");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t, format, language }, claim] = await Promise.all([getI18n(), adminOpsApi().claims.get(id)]);
  if (!claim) return <NotFoundPanel />;
  const decided = claim.decision !== null;
  const canDecide = !decided && claim.status !== "awaiting_guest" && claim.status !== "closed";
  const when = (value: string) => formatDateTime(value, language.dateLocale);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/resolution", label: t("admin.nav.resolution") }}
        title={<span className="flex flex-wrap items-center gap-2">{claim.code} · {t(`admin.ops.claimKind.${claim.kind}`)} <StatusBadge status={claim.status} /></span>}
        description={claim.listingTitle}
        actions={
          <div className="flex flex-wrap gap-2">
            {canDecide ? (
              <FormDialog
                action={decideClaimAction.bind(null, claim.id)}
                label={t("admin.ops.decide")}
                title={t("admin.ops.decideTitle", { code: claim.code })}
                description={t("admin.ops.decideHelp", { limit: format.money(claim.fundLimit) })}
                variant="primary"
                fields={[
                  { name: "outcome", label: t("admin.ops.outcome"), type: "select", required: true, options: (["approved", "partially_approved", "rejected"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) })) },
                  { name: "approvedAmount", label: t("admin.ops.approvedAmount"), type: "number", initial: String(claim.requestedAmount), helper: t("admin.ops.approvedAmountHelp", { amount: format.money(claim.requestedAmount) }) },
                  { name: "payer", label: t("admin.ops.payer"), type: "select", options: (["guest", "fund"] as const).map((value) => ({ value, label: t(`admin.ops.payerOption.${value}`) })) },
                ]}
                successMessage={t("admin.ops.decisionSaved")}
              />
            ) : null}
            {claim.status === "awaiting_guest" || claim.status === "under_review" ? (
              <ActionButton action={escalateClaimAction.bind(null, claim.id)} label={t("admin.ops.escalate")} confirmTitle={t("admin.ops.escalate")} reason="required" successMessage={t("admin.ops.actionSaved")} />
            ) : null}
            {decided && claim.status !== "closed" ? (
              <ActionButton action={closeClaimAction.bind(null, claim.id)} label={t("admin.ops.closeCase")} confirmTitle={t("admin.ops.closeCase")} reason="optional" successMessage={t("admin.ops.actionSaved")} />
            ) : null}
          </div>
        }
      />
      <div className="grid gap-4 wide:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-4">
          <Panel title={t("admin.ops.details")}>
            <DetailList
              items={[
                { label: t("admin.common.reservation"), value: <TextLink href={`/admin/reservations/${claim.reservationId}`}>{claim.reservationCode}</TextLink> },
                { label: t("admin.common.host"), value: <TextLink href={`/admin/users/${claim.host.id}`}>{claim.host.name}</TextLink> },
                { label: t("admin.common.guest"), value: <TextLink href={`/admin/users/${claim.guest.id}`}>{claim.guest.name}</TextLink> },
                { label: t("admin.ops.requested"), value: claim.requestedAmount ? format.money(claim.requestedAmount) : "—" },
                { label: t("admin.ops.filed"), value: when(claim.filedAt) },
                { label: t("admin.ops.checkOut"), value: format.date(claim.checkOut, "dayMonth") },
                { label: t("admin.ops.guestRespondBy"), value: when(claim.guestRespondBy) },
                { label: t("admin.ops.decideBy"), value: when(claim.decideBy) },
                { label: t("admin.ops.fundLimit"), value: format.money(claim.fundLimit) },
              ]}
            />
            <p className="mt-4 text-body text-ink">{claim.description}</p>
          </Panel>
          <Panel title={t("admin.ops.evidence")} description={t("admin.ops.evidenceHelp")}>
            <ul className="grid grid-cols-2 gap-3 desktop:grid-cols-3">
              {claim.evidence.map((file) => (
                <li key={file.id} className="overflow-hidden rounded-tile border border-border">
                  {file.kind === "image" && file.url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL; not optimisable
                    <img src={file.url} alt={file.name} className="aspect-[4/3] w-full object-cover" />
                  ) : (
                    <span className="flex aspect-[4/3] items-center justify-center bg-surface-subtle text-ink-subtle">
                      <FileText className="size-8" aria-hidden="true" />
                    </span>
                  )}
                  <p className="truncate px-2 py-1.5 text-caption text-ink-secondary">{file.name}</p>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title={t("admin.ops.guestResponse")} actions={<StatusBadge status={claim.guestResponse} />}>
            <p className="text-body text-ink-secondary">{claim.guestStatement || t("admin.ops.noStatement")}</p>
          </Panel>
          <Panel title={t("admin.ops.history")}>
            <ol className="flex flex-col gap-2">
              {claim.history.map((entry) => (
                <li key={entry.id} className="rounded-tile border border-border px-3 py-2">
                  <p className="text-small font-semibold text-ink">{t(`admin.ops.event.${entry.action}`)} · {entry.actor.name}</p>
                  <p className="text-caption text-ink-subtle">{when(entry.at)}</p>
                  {entry.comment ? <p className="mt-1 text-small text-ink-secondary">{entry.comment}</p> : null}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="flex flex-col gap-4">
          <Panel title={t("admin.ops.decision")}>
            {claim.decision ? (
              <DetailList
                columns={1}
                items={[
                  { label: t("admin.ops.approvedAmount"), value: format.money(claim.decision.approvedAmount) },
                  { label: t("admin.ops.payer"), value: t(`admin.ops.payerOption.${claim.decision.payer}`) },
                  { label: t("admin.ops.decidedBy"), value: `${claim.decision.decidedBy} · ${when(claim.decision.decidedAt)}` },
                  { label: t("admin.audit.reason"), value: claim.decision.reason },
                  ...(claim.decision.approvalId ? [{ label: t("admin.nav.approvals"), value: <TextLink href={`/admin/approvals/${claim.decision.approvalId}`}>{t("admin.ops.fundApproval")}</TextLink> }] : []),
                ]}
              />
            ) : (
              <p className="text-small text-ink-subtle">{claim.status === "awaiting_guest" ? t("admin.ops.waitingGuest") : t("admin.ops.noDecision")}</p>
            )}
          </Panel>
          <Panel title={t("admin.ops.internalNotes")} actions={<FormDialog action={addClaimNoteAction.bind(null, claim.id)} label={t("admin.ops.addNote")} title={t("admin.ops.addNote")} reason="none" fields={[{ name: "body", label: t("admin.ops.note"), type: "textarea", required: true }]} successMessage={t("admin.ops.noteAdded")} />}>
            {claim.notes.length ? (
              <ul className="flex flex-col gap-2">
                {claim.notes.map((note) => (
                  <li key={note.id} className="rounded-tile bg-warning-tint px-3 py-2">
                    <p className="text-small text-ink">{note.body}</p>
                    <p className="mt-0.5 text-caption text-ink-subtle">{note.author} · {when(note.at)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-ink-subtle">{t("admin.ops.noNotes")}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

export default adminPage(ClaimPage);
