/*
 * File: features/admin/components/live-support.tsx — the support desk on the Stayverz API (web Sprint 8).
 *
 * Why: when Support is live (config/live-areas.ts), /admin/support shows the API's case queue and /admin/support/:id
 * one case. Staff answer the member in the case's conversation (typed, or a saved reply in English or Bangla), keep
 * internal notes only staff see, take or hand over the case, and change its status or priority.
 *
 *   LiveSupportDesk   the queue: Active / Mine / Unassigned / Overdue / Resolved / Closed, search, priority, category
 *   LiveSupportCase   one case: the conversation, notes, the member and the booking, and the actions
 *
 * Data: services/stayverz/support.ts (GET /v1/admin/support/desk…). Actions: features/admin/support-live-actions.ts.
 */
import { UserCheck } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { DetailList, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { assignCaseAction, noteCaseAction, replyCaseAction, statusCaseAction, takeCaseAction } from "@/features/admin/support-live-actions";
import { dayOf, formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { SupportCase, SupportCaseRow } from "@/services/stayverz/support";
import type { Page } from "@/types/admin";

type Params = Record<string, string | string[] | undefined>;
const PRIORITY_TONE: Record<string, "neutral" | "warning" | "danger"> = { normal: "neutral", high: "warning", urgent: "danger" };
const CATEGORIES = ["booking", "payment", "refund", "listing", "safety", "access", "account", "other"] as const;
/** "manual_required" → "Manual required" for words without a translation. */
const humanize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—");

function words(i18n: I18n) {
  const { t, language } = i18n;
  return {
    when: (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—"),
    word: (prefix: string, value: string | null) => (value ? t(`${prefix}.${value}` as MessageKey) || humanize(value) : "—"),
  };
}

// ───────────────────────── the queue ─────────────────────────

/** Queue tabs: the value of ?view= and the counts entry it shows. */
const VIEWS: { value: string; label: MessageKey; count: string }[] = [
  { value: "", label: "admin.desk.viewActive", count: "active" },
  { value: "mine", label: "admin.desk.viewMine", count: "mine" },
  { value: "unassigned", label: "admin.desk.viewUnassigned", count: "unassigned" },
  { value: "overdue", label: "admin.desk.viewOverdue", count: "overdue" },
  { value: "resolved", label: "admin.status.resolved", count: "resolved" },
  { value: "closed", label: "admin.status.closed", count: "closed" },
];

/** ?view= → the API's status / assigned / overdue filters. */
export function deskFilters(view: string): { status?: string; assigned?: string; overdue?: boolean } {
  switch (view) {
    case "mine":
      return { assigned: "me" };
    case "unassigned":
      return { assigned: "none" };
    case "overdue":
      return { overdue: true };
    case "resolved":
    case "closed":
      return { status: view };
    default:
      return {};
  }
}

export function LiveSupportDesk({ page, i18n, params }: { page: Page<SupportCaseRow> & { counts: Record<string, number> }; i18n: I18n; params: Params }) {
  const { t, format } = i18n;
  const { when, word } = words(i18n);
  const columns: Column<SupportCaseRow>[] = [
    {
      key: "subject",
      header: t("admin.support.subject"),
      cell: (row) => (
        <span className="grid gap-0.5">
          <span className="font-semibold text-ink">{row.subject}</span>
          <span className="text-caption text-ink-subtle">{row.code} · {word("admin.desk.category", row.category)}{row.kind === "urgent" ? ` · ${t("admin.desk.urgentHelp")}` : ""}</span>
        </span>
      ),
    },
    { key: "requester", header: t("admin.support.requester"), cell: (row) => `${row.requester.displayName} · ${word("admin.bookings.role", row.requester.role)}` },
    { key: "booking", header: t("admin.common.reservation"), cell: (row) => row.booking?.code ?? "—", desktopOnly: true },
    { key: "priority", header: t("admin.support.priority"), cell: (row) => <Badge tone={PRIORITY_TONE[row.priority] ?? "neutral"}>{word("admin.priority", row.priority)}</Badge> },
    { key: "assignee", header: t("admin.support.assignee"), cell: (row) => row.assignee?.displayName ?? t("admin.support.unassigned"), desktopOnly: true },
    {
      key: "due",
      header: t("admin.desk.answerBy"),
      cell: (row) =>
        row.firstResponseAt ? <span className="text-caption text-ink-subtle">{t("admin.desk.answered")}</span> : <span className={cn("text-small", row.overdue && "font-semibold text-danger")}>{row.overdue ? t("admin.desk.overdue") : when(row.firstResponseDueAt)}</span>,
      desktopOnly: true,
    },
    { key: "updated", header: t("admin.common.updated"), cell: (row) => format.date(dayOf(row.updatedAt), "dayMonth"), desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];
  return (
    <>
      <PageHeader title={t("admin.support.title")} description={t("admin.desk.subtitle")} />
      <FilterTabs pathname="/admin/support" params={params} name="view" options={VIEWS.map((v) => ({ value: v.value, label: t(v.label), count: page.counts[v.count] ?? 0 }))} />
      <ListToolbar
        placeholder={t("admin.desk.search")}
        filters={[
          { name: "priority", label: t("admin.desk.anyPriority"), options: ["urgent", "high", "normal"].map((p) => ({ value: p, label: t(`admin.priority.${p}` as MessageKey) })) },
          { name: "type", multiple: true, label: t("admin.common.allTypes"), options: CATEGORIES.map((c) => ({ value: c, label: t(`admin.desk.category.${c}` as MessageKey) })) },
        ]}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/support/${row.id}`} pathname="/admin/support" params={params} />
    </>
  );
}

// ───────────────────────── one case ─────────────────────────

export function LiveSupportCase({ item: c, i18n, me, canManage }: { item: SupportCase; i18n: I18n; me: string; canManage: boolean }) {
  const { t, format } = i18n;
  const { when, word } = words(i18n);
  const nextStatuses = ({ open: ["pending", "resolved", "closed"], pending: ["open", "resolved", "closed"], resolved: ["open", "closed"], closed: [] } as Record<string, string[]>)[c.status] ?? [];

  const actions = canManage ? (
    <>
      {c.canReply ? (
        <FormDialog
          action={replyCaseAction.bind(null, c.id)}
          label={t("admin.desk.reply")}
          title={t("admin.desk.replyTitle", { name: c.requester.displayName ?? "" })}
          description={t("admin.desk.replyHelp")}
          fields={[
            ...(c.savedReplies.length ? [{ name: "savedReplyId", label: t("admin.desk.savedReply"), type: "select" as const, options: c.savedReplies.map((r) => ({ value: r.id, label: r.title })), helper: t("admin.desk.savedReplyHelp") }] : []),
            ...(c.savedReplies.length ? [{ name: "lang", label: t("admin.desk.replyLanguage"), type: "select" as const, options: [{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }], initial: "en" }] : []),
            { name: "body", label: t("admin.desk.yourAnswer"), type: "textarea" },
          ]}
          reason="none"
          variant="primary"
          successMessage={t("admin.support.replySent")}
        />
      ) : null}
      <FormDialog action={noteCaseAction.bind(null, c.id)} label={t("admin.support.addNote")} title={t("admin.support.internalNotes")} description={t("admin.support.notesHelp")} fields={[{ name: "body", label: t("admin.desk.note"), type: "textarea", required: true }]} reason="none" successMessage={t("admin.support.noteAdded")} />
      {c.assignee?.id !== me && c.status !== "closed" ? (
        <ActionButton action={takeCaseAction.bind(null, c.id, me)} label={t("admin.desk.takeIt")} confirmTitle={t("admin.desk.takeItTitle", { code: c.code })} reason="none" icon={<UserCheck className="size-4" aria-hidden="true" />} successMessage={t("admin.support.updated")} />
      ) : null}
      {c.status !== "closed" ? (
        <FormDialog
          action={assignCaseAction.bind(null, c.id)}
          label={t("admin.desk.handOver")}
          title={t("admin.desk.handOverTitle", { code: c.code })}
          fields={[{ name: "staffId", label: t("admin.support.assignee"), type: "select", options: [{ value: "", label: t("admin.support.unassigned") }, ...c.staff.map((s) => ({ value: s.id, label: s.displayName }))], initial: c.assignee?.id ?? "" }]}
          reason="none"
          successMessage={t("admin.support.updated")}
        />
      ) : null}
      {nextStatuses.length ? (
        <FormDialog
          action={statusCaseAction.bind(null, c.id)}
          label={t("admin.desk.changeStatus")}
          title={t("admin.desk.changeStatusTitle", { code: c.code })}
          description={t("admin.desk.changeStatusHelp")}
          fields={[
            { name: "status", label: t("admin.common.status"), type: "select", required: true, options: [c.status, ...nextStatuses].map((s) => ({ value: s, label: t(`admin.status.${s}` as MessageKey) })), initial: c.status },
            { name: "priority", label: t("admin.support.priority"), type: "select", options: ["normal", "high", "urgent"].map((p) => ({ value: p, label: t(`admin.priority.${p}` as MessageKey) })), initial: c.priority },
          ]}
          reason="none"
          successMessage={t("admin.support.updated")}
        />
      ) : null}
    </>
  ) : null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/support", label: t("admin.nav.tickets") }}
        title={c.subject}
        description={`${c.code} · ${word("admin.desk.category", c.category)}${c.kind === "urgent" ? ` · ${t("admin.desk.urgentHelp")}` : ""}`}
        actions={
          <>
            <Badge tone={PRIORITY_TONE[c.priority] ?? "neutral"}>{word("admin.priority", c.priority)}</Badge>
            <StatusBadge status={c.status} />
            {actions}
          </>
        }
      />
      {c.overdue ? <p className="mb-6 rounded-control bg-danger-tint px-3 py-2 text-small text-danger">{t("admin.desk.overdueBanner", { when: when(c.firstResponseDueAt) })}</p> : null}
      {!c.canReply && c.status !== "closed" ? <p className="mb-6 rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{t("admin.desk.noConversation")}</p> : null}

      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          <Panel title={t("admin.desk.whatTheyWrote")}>
            <p className="whitespace-pre-line text-small text-ink">{c.description}</p>
            <p className="mt-2 text-caption text-ink-subtle">{when(c.createdAt)}</p>
          </Panel>
          <Panel title={t("admin.support.messages")} description={t("admin.desk.messagesHelp")} flush>
            {c.messages.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.desk.noMessages")}</p> : (
              <ol className="grid gap-3 p-5">
                {c.messages.map((m) => (
                  <li key={m.id} className={cn("max-w-[85%] rounded-tile px-3.5 py-2.5 text-small", m.side === "staff" ? "ml-auto bg-primary-tint" : m.side === "member" ? "bg-surface-subtle" : "mx-auto bg-transparent text-center text-caption text-ink-subtle")}>
                    {m.side === "system" ? null : (
                      <p className="mb-0.5 text-caption font-semibold text-ink-secondary">{m.side === "ai" ? t("admin.desk.assistant") : m.sender?.displayName ?? "—"}</p>
                    )}
                    <p className="whitespace-pre-line text-ink">{m.unsent ? <em className="text-ink-subtle">{t("admin.desk.unsent")}</em> : m.body ?? (m.hasMedia ? t("admin.desk.attachment") : "—")}</p>
                    <p className="mt-1 text-caption text-ink-subtle">{when(m.createdAt)}{m.held ? ` · ${t("admin.desk.held")}` : ""}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="grid content-start gap-6">
          <Panel title={t("admin.desk.case")}>
            <DetailList
              columns={1}
              items={[
                { label: t("admin.support.requester"), value: (
                  <span className="grid gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <TextLink href={`/admin/users/${c.requester.id}`}>{c.requester.displayName ?? "—"}</TextLink>
                      <span className="text-caption text-ink-subtle">{word("admin.bookings.role", c.requester.role)}</span>
                      {c.requester.identityVerified ? <StatusBadge status="verified" /> : null}
                    </span>
                    {c.requester.email ? <a className="text-small text-ink-secondary hover:underline" href={`mailto:${c.requester.email}`}>{c.requester.email}</a> : null}
                    {c.requester.phone ? <a className="text-small text-ink-secondary hover:underline" href={`tel:${c.requester.phone}`}>{c.requester.phone}</a> : null}
                  </span>
                ) },
                { label: t("admin.support.assignee"), value: c.assignee?.displayName ?? t("admin.support.unassigned") },
                ...(c.booking
                  ? [{ label: t("admin.common.reservation"), value: (
                      <span className="grid gap-0.5">
                        <span className="flex items-center gap-2"><TextLink href={`/admin/reservations/${c.booking.id}`}>{c.booking.code}</TextLink><StatusBadge status={c.booking.status} /></span>
                        <span className="text-caption text-ink-subtle">{c.booking.listing.title} · {format.date(c.booking.checkIn, "dayMonth")} – {format.date(c.booking.checkOut, "dayMonthYear")}</span>
                      </span>
                    ) }]
                  : []),
                { label: t("admin.desk.answerBy"), value: c.firstResponseAt ? `${t("admin.desk.answered")} · ${when(c.firstResponseAt)}` : when(c.firstResponseDueAt) },
                ...(c.resolvedAt ? [{ label: t("admin.status.resolved"), value: when(c.resolvedAt) }] : []),
                ...(c.closedAt ? [{ label: t("admin.status.closed"), value: when(c.closedAt) }] : []),
              ]}
            />
          </Panel>
          <Panel title={t("admin.support.internalNotes")} description={t("admin.support.notesHelp")} flush>
            {c.notes.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.desk.noNotes")}</p> : (
              <ol className="divide-y divide-border">
                {c.notes.map((n) => (
                  <li key={n.id} className="grid gap-1 px-5 py-3 text-small">
                    <p className="whitespace-pre-line text-ink">{n.body}</p>
                    <p className="text-caption text-ink-subtle">{n.author?.displayName ?? "—"} · {when(n.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
