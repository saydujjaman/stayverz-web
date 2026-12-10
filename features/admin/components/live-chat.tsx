/*
 * File: features/admin/components/live-chat.tsx — conversations, inbox and moderation on the Stayverz API (web Sprint 9).
 *
 * Why: when Conversations are live (config/live-areas.ts) these replace the sample-data screens.
 *
 *   LiveConversations  /admin/support/conversations — every guest–host chat with guest, host, listing, booking,
 *                      message count and guard flags; tabs All / Bookings / Inquiries / Flagged with counts; search.
 *                      No message text here: reading a chat happens on its page after giving a reason.
 *   LiveInbox          /admin/support/chat — the Stayverz inbox (SMS, WhatsApp, Messenger, email, web chat): tabs
 *                      Open / Waiting / Closed / All, a channel filter, and the picked thread (?thread=) with reply,
 *                      close / reopen and take over from the assistant / hand back.
 *   LiveModeration     /admin/support/moderation — messages the guard held (release or remove) and muted or warned
 *                      members (unmute), with names, strikes and where each message was written.
 *
 * Data: services/stayverz/chat.ts. Actions: features/admin/chat-live-actions.ts.
 */
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { EmptyState, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { heldAction, inboxReplyAction, inboxStepAction, unmuteAction } from "@/features/admin/chat-live-actions";
import { formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { ChatRow, HeldMessage, InboxMessage, InboxRow, Restriction } from "@/services/stayverz/chat";
import type { Page } from "@/types/admin";

type Params = Record<string, string | string[] | undefined>;
const param = (params: Params, name: string) => (typeof params[name] === "string" ? (params[name] as string) : "");
/** "sent_back" → "Sent back" for words without a translation. */
const humanize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—");

function words(i18n: I18n) {
  const { t, language } = i18n;
  return {
    when: (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—"),
    word: (prefix: string, value: string | null) => (value ? t(`${prefix}.${value}` as MessageKey) || humanize(value) : "—"),
  };
}

/** Small warning chips for guard event kinds (contact details, spam, too fast, mute). */
function Flags({ kinds, held, i18n }: { kinds: string[]; held: number; i18n: I18n }) {
  const { t } = i18n;
  const { word } = words(i18n);
  if (!kinds.length && !held) return <span className="text-ink-subtle">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {held ? <span className="rounded-[5px] bg-danger-tint px-1.5 py-0.5 text-caption font-medium text-danger">{t("admin.chatDesk.heldCount", { count: held })}</span> : null}
      {kinds.map((k) => <span key={k} className="rounded-[5px] bg-warning-tint px-1.5 py-0.5 text-caption font-medium text-warning">{word("admin.chatDesk.flag", k)}</span>)}
    </span>
  );
}

// ───────────────────────── guest–host conversations ─────────────────────────

/** ?view= of the conversation list → the API's kind / flagged filters. */
export function chatFilters(view: string): { kind?: string; flagged?: boolean } {
  if (view === "booking" || view === "inquiry") return { kind: view };
  if (view === "flagged") return { flagged: true };
  return {};
}

export function LiveConversations({ page, i18n, params }: { page: Page<ChatRow> & { counts: Record<string, number> }; i18n: I18n; params: Params }) {
  const { t, format } = i18n;
  const { when, word } = words(i18n);
  const columns: Column<ChatRow>[] = [
    {
      key: "people",
      header: t("admin.support.participants"),
      cell: (row) => (
        <span className="grid gap-0.5">
          <span className="font-semibold text-ink">{row.guest?.displayName ?? "—"} ↔ {row.host?.displayName ?? "—"}</span>
          <span className="text-caption text-ink-subtle">{word("admin.chatDesk.kind", row.kind)}{row.assistant === "human" ? ` · ${t("admin.chatDesk.staffAnswering")}` : ""}</span>
        </span>
      ),
    },
    { key: "listing", header: t("admin.reservations.listing"), cell: (row) => row.listing?.title ?? "—", desktopOnly: true },
    { key: "booking", header: t("admin.common.reservation"), cell: (row) => (row.booking ? <span className="flex items-center gap-2">{row.booking.code}<StatusBadge status={row.booking.status} /></span> : "—"), desktopOnly: true },
    { key: "count", header: t("admin.support.messages"), cell: (row) => format.number(row.messageCount), align: "right", desktopOnly: true },
    { key: "flags", header: t("admin.moderation.reasons"), cell: (row) => <Flags kinds={row.flags} held={row.heldCount} i18n={i18n} /> },
    { key: "last", header: t("admin.support.lastMessage"), cell: (row) => when(row.lastMessageAt) },
  ];
  const views = [
    { value: "", label: t("admin.common.all"), count: page.counts.all ?? 0 },
    { value: "booking", label: t("admin.chatDesk.viewBookings"), count: page.counts.booking ?? 0 },
    { value: "inquiry", label: t("admin.chatDesk.viewInquiries"), count: page.counts.inquiry ?? 0 },
    { value: "flagged", label: t("admin.status.flagged"), count: page.counts.flagged ?? 0 },
  ];
  return (
    <>
      <PageHeader title={t("admin.support.conversationsTitle")} description={t("admin.chatDesk.listHelp")} />
      <FilterTabs pathname="/admin/support/conversations" params={params} name="view" options={views} />
      <ListToolbar placeholder={t("admin.chatDesk.search")} />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/support/conversations/${row.id}`} pathname="/admin/support/conversations" params={params} emptyTitle={t("admin.chatDesk.empty")} />
    </>
  );
}

// ───────────────────────── the Stayverz inbox ─────────────────────────

const CHANNELS = ["sms", "whatsapp", "messenger", "email", "web", "help"] as const;

/** ?view= of the inbox → the API's status filter ("waiting" is open threads, sorted by the API, marked per row). */
export function inboxFilters(view: string): { status?: string } {
  if (view === "closed") return { status: "closed" };
  if (view === "all") return {};
  return { status: "open" };
}

export function LiveInbox({
  page,
  i18n,
  params,
  thread,
  canManage,
}: {
  page: Page<InboxRow> & { counts: Record<string, number> };
  i18n: I18n;
  params: Params;
  thread: { id: string; row: InboxRow | null; messages: InboxMessage[]; contact: { name: string | null; phone: string | null; email: string | null } } | null;
  canManage: boolean;
}) {
  const { t } = i18n;
  const { when, word } = words(i18n);
  const view = param(params, "view");
  // "waiting" is a view of open threads: keep only the rows that wait for an answer
  const rows = view === "waiting" ? { ...page, items: page.items.filter((r) => r.waiting) } : page;
  const keep = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && k !== "thread" ? [[k, v]] : [])));
  const hrefFor = (id: string) => `/admin/support/chat?${new URLSearchParams([...keep.entries(), ["thread", id]]).toString()}`;
  const who = (row: InboxRow) => row.member?.displayName ?? row.contact.name ?? row.from ?? "—";

  const columns: Column<InboxRow>[] = [
    {
      key: "from",
      header: t("admin.chatDesk.from"),
      cell: (row) => (
        <span className="grid gap-0.5">
          <span className={cn("text-ink", row.waiting && "font-semibold")}>{who(row)}</span>
          <span className="text-caption text-ink-subtle">{word("admin.chatDesk.channel", row.channel)}{row.from && who(row) !== row.from ? ` · ${row.from}` : ""}</span>
        </span>
      ),
    },
    { key: "last", header: t("admin.support.lastMessage"), cell: (row) => <span className="line-clamp-2 text-small text-ink-secondary">{row.lastMessage?.body ?? "—"}</span>, desktopOnly: true },
    { key: "reply", header: t("admin.chatDesk.lastAnswer"), cell: (row) => (row.lastReplyBy ? `${row.lastReplyBy.name ?? t("admin.desk.assistant")} · ${when(row.lastReplyBy.at)}` : "—"), desktopOnly: true },
    { key: "at", header: t("admin.common.updated"), cell: (row) => when(row.lastMessageAt) },
    {
      key: "status",
      header: t("admin.common.status"),
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.status} />
          {row.waiting ? <Badge tone="warning">{t("admin.chatDesk.waiting")}</Badge> : null}
          {row.assistantMode === "ai" ? <Badge tone="teal">{t("admin.desk.assistant")}</Badge> : null}
        </span>
      ),
    },
  ];

  const views = [
    { value: "", label: t("admin.status.open"), count: page.counts.open ?? 0 },
    { value: "waiting", label: t("admin.chatDesk.waiting"), count: page.counts.waiting ?? 0 },
    { value: "closed", label: t("admin.status.closed"), count: page.counts.closed ?? 0 },
    { value: "all", label: t("admin.common.all") },
  ];

  const row = thread?.row ?? null;
  return (
    <>
      <PageHeader title={t("admin.nav.chat")} description={<>{t("admin.chatDesk.inboxHelp")} <TextLink href="/admin/support/conversations">{t("admin.chatDesk.guestHostChats")}</TextLink></>} />
      {thread ? (
        <Panel
          className="mb-6"
          title={row ? who(row) : t("admin.chatDesk.thread")}
          description={[thread.contact.phone, thread.contact.email, row ? word("admin.chatDesk.channel", row.channel) : null].filter(Boolean).join(" · ") || undefined}
          actions={
            canManage ? (
              <span className="flex flex-wrap gap-2">
                <FormDialog action={inboxReplyAction.bind(null, thread.id)} label={t("admin.chatDesk.answer")} title={t("admin.chatDesk.answerTitle")} description={t("admin.chatDesk.answerHelp")} fields={[{ name: "text", label: t("admin.desk.yourAnswer"), type: "textarea", required: true }]} reason="none" variant="primary" successMessage={t("admin.support.replySent")} />
                {row?.assistantMode !== "human" ? <ActionButton action={inboxStepAction.bind(null, thread.id, "takeover")} label={t("admin.chatDesk.takeOver")} confirmTitle={t("admin.chatDesk.takeOverTitle")} reason="none" successMessage={t("admin.support.updated")} /> : null}
                {row?.assistantMode !== "ai" ? <ActionButton action={inboxStepAction.bind(null, thread.id, "resume")} label={t("admin.chatDesk.handBack")} confirmTitle={t("admin.chatDesk.handBackTitle")} reason="none" successMessage={t("admin.support.updated")} /> : null}
                {row?.status !== "closed" ? <ActionButton action={inboxStepAction.bind(null, thread.id, "close")} label={t("admin.chatDesk.close")} confirmTitle={t("admin.chatDesk.closeTitle")} reason="none" variant="ghost" successMessage={t("admin.support.updated")} /> : null}
                {row?.status !== "open" ? <ActionButton action={inboxStepAction.bind(null, thread.id, "reopen")} label={t("admin.chatDesk.reopen")} confirmTitle={t("admin.chatDesk.reopenTitle")} reason="none" variant="ghost" successMessage={t("admin.support.updated")} /> : null}
              </span>
            ) : null
          }
          flush
        >
          {thread.messages.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.desk.noMessages")}</p> : (
            <ol className="grid max-h-[28rem] gap-3 overflow-y-auto p-5">
              {thread.messages.map((m) => (
                <li key={m.id} className={cn("max-w-[85%] rounded-tile px-3.5 py-2.5 text-small", m.direction === "outbound" ? "ml-auto bg-primary-tint" : "bg-surface-subtle", m.held && "outline-dashed outline-1 outline-warning")}>
                  {m.direction === "outbound" ? <p className="mb-0.5 text-caption font-semibold text-ink-secondary">{m.repliedBy ?? (m.isAi ? t("admin.desk.assistant") : "Stayverz")}</p> : null}
                  <p className="whitespace-pre-line text-ink">{m.body ?? "—"}</p>
                  <p className="mt-1 text-caption text-ink-subtle">{when(m.createdAt)}{m.held ? ` · ${t("admin.desk.held")}` : ""}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      ) : null}
      <FilterTabs pathname="/admin/support/chat" params={params} name="view" options={views} />
      <ListToolbar
        placeholder={t("admin.chatDesk.inboxSearch")}
        filters={[{ name: "channel", label: t("admin.chatDesk.anyChannel"), options: CHANNELS.map((c) => ({ value: c, label: `${word("admin.chatDesk.channel", c)} (${page.counts[c] ?? 0})` })) }]}
      />
      <DataTable page={rows} columns={columns} rowKey={(r) => r.id} rowHref={(r) => hrefFor(r.id)} pathname="/admin/support/chat" params={params} emptyTitle={t("admin.chatDesk.inboxEmpty")} />
    </>
  );
}

// ───────────────────────── moderation ─────────────────────────

export function LiveModeration({
  i18n,
  params,
  held,
  muted,
  canManage,
}: {
  i18n: I18n;
  params: Params;
  held: (Page<HeldMessage> & { counts: Record<string, number> }) | null;
  muted: { items: Restriction[]; counts: Record<string, number> } | null;
  canManage: boolean;
}) {
  const { t } = i18n;
  const { when, word } = words(i18n);
  const view = param(params, "view") === "muted" ? "muted" : "";
  const counts = held?.counts ?? {};
  const views = [
    { value: "", label: t("admin.chatDesk.heldTab"), count: counts.held ?? 0 },
    { value: "muted", label: t("admin.chatDesk.mutedTab"), count: (muted?.counts.muted ?? counts.muted ?? 0) + (muted?.counts.warned ?? 0) },
  ];

  const heldColumns: Column<HeldMessage>[] = [
    { key: "body", header: t("admin.chatDesk.message"), cell: (m) => <span className="line-clamp-3 whitespace-pre-line text-small text-ink">{m.body ?? "—"}</span> },
    { key: "reason", header: t("admin.moderation.reasons"), cell: (m) => <Badge tone="warning">{word("admin.chatDesk.heldReason", m.reason)}</Badge> },
    {
      key: "sender",
      header: t("admin.chatDesk.sender"),
      cell: (m) =>
        m.sender ? (
          <span className="grid gap-0.5">
            <TextLink href={`/admin/users/${m.sender.id}`}>{m.sender.displayName ?? "—"}</TextLink>
            <span className="text-caption text-ink-subtle">{t("admin.chatDesk.strikes", { count: m.sender.strikes })}{m.sender.muted ? ` · ${t("admin.chatDesk.mutedUntil", { when: when(m.sender.mutedUntil) })}` : ""}</span>
          </span>
        ) : (
          <span className="text-small text-ink-secondary">{m.visitor?.name ?? m.visitor?.address ?? t("admin.chatDesk.visitor")}</span>
        ),
    },
    {
      key: "where",
      header: t("admin.chatDesk.where"),
      cell: (m) => {
        const c = m.conversation;
        if (c.kind === "channel") return word("admin.chatDesk.channel", c.channel);
        return (
          <span className="grid gap-0.5">
            {c.booking ? <TextLink href={`/admin/reservations/${c.booking.id}`}>{c.booking.code ?? "—"}</TextLink> : <span>{word("admin.chatDesk.kind", c.kind)}</span>}
            {c.listing ? <span className="text-caption text-ink-subtle">{c.listing.title ?? "—"}</span> : null}
          </span>
        );
      },
      desktopOnly: true,
    },
    { key: "at", header: t("admin.chatDesk.heldAt"), cell: (m) => when(m.heldAt), desktopOnly: true },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("admin.moderation.actions"),
            control: true,
            cell: (m: HeldMessage) => (
              <span className="flex flex-wrap gap-1">
                <ActionButton action={heldAction.bind(null, m.id, "release")} label={t("admin.chatDesk.release")} confirmTitle={t("admin.chatDesk.releaseTitle")} confirmBody={t("admin.chatDesk.releaseBody")} reason="none" variant="secondary" successMessage={t("admin.chatDesk.released")} />
                <ActionButton action={heldAction.bind(null, m.id, "remove")} label={t("admin.chatDesk.remove")} confirmTitle={t("admin.chatDesk.removeTitle")} confirmBody={t("admin.chatDesk.removeBody")} reason="none" variant="danger" successMessage={t("admin.chatDesk.removedDone")} />
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader title={t("admin.moderation.title")} description={t("admin.chatDesk.moderationHelp")} />
      <FilterTabs pathname="/admin/support/moderation" params={params} name="view" options={views} />
      {view === "muted" ? (
        <Panel flush>
          {!muted || muted.items.length === 0 ? <EmptyState title={t("admin.chatDesk.noMuted")} /> : (
            <ul className="divide-y divide-border">
              {muted.items.map((r) => (
                <li key={r.userId} className="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-start">
                  <span className="grid gap-0.5">
                    <TextLink href={`/admin/users/${r.userId}`}>{r.displayName ?? "—"}</TextLink>
                    <span className="text-caption text-ink-subtle">{[r.email, r.phone].filter(Boolean).join(" · ") || "—"}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {r.muted ? <Badge tone="danger">{t("admin.chatDesk.mutedUntil", { when: when(r.mutedUntil) })}</Badge> : <Badge tone="warning">{t("admin.chatDesk.warned")}</Badge>}
                      <span className="text-caption text-ink-subtle">{t("admin.chatDesk.strikes", { count: r.strikes })}{r.reason ? ` · ${r.reason}` : ""}</span>
                    </span>
                  </span>
                  <ol className="grid gap-1 text-small">
                    {r.recentEvents.length === 0 ? <li className="text-ink-subtle">—</li> : r.recentEvents.map((e) => (
                      <li key={e.id} className="text-ink-secondary">
                        <span className="font-medium text-ink">{word("admin.chatDesk.flag", e.kind)} · {word("admin.chatDesk.action", e.action)}</span>
                        {e.excerpt ? <> — “{e.excerpt}”</> : null}
                        <span className="text-caption text-ink-subtle"> · {when(e.createdAt)}</span>
                      </li>
                    ))}
                  </ol>
                  {canManage ? <ActionButton action={unmuteAction.bind(null, r.userId)} label={t("admin.chatDesk.unmute")} confirmTitle={t("admin.chatDesk.unmuteTitle", { name: r.displayName ?? "" })} confirmBody={t("admin.chatDesk.unmuteBody")} reason="none" successMessage={t("admin.chatDesk.unmuted")} /> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : held ? (
        <DataTable page={held} columns={heldColumns} rowKey={(m) => m.id} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.chatDesk.noHeld")} />
      ) : null}
    </>
  );
}
