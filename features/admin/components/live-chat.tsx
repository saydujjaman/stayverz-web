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
 *   LiveModeration     /admin/support/moderation — tabs:
 *                        Held       messages the guard held (release or remove), with sender, strikes and where
 *                        Muted      muted or warned members (unmute, or block from every chat)
 *                        Rules      (web Sprint 10) the guard's rules: what each catches, block or mask, on / off,
 *                                   how often it fired in 30 days; add, change, switch, delete; try a message;
 *                                   the guard's settings with links to change them
 *                        Blocked    (web Sprint 10) members, phones, emails and web visitors blocked from every chat;
 *                                   search, kind filter; block, unblock
 *                        Log        (web Sprint 10) everything the guard did, with member, message excerpt, rules,
 *                                   reviewer; search, kind and action filters
 *
 * Data: services/stayverz/chat.ts. Actions: features/admin/chat-live-actions.ts.
 */
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { EmptyState, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import {
  addRuleAction,
  blockAction,
  blockMemberAction,
  deleteRuleAction,
  editRuleAction,
  heldAction,
  inboxReplyAction,
  inboxStepAction,
  ruleOnOffAction,
  unblockAction,
  unmuteAction,
} from "@/features/admin/chat-live-actions";
import { GuardTester } from "@/features/admin/components/guard-tester";
import { settingSlug } from "@/features/admin/setting-values";
import { formatDateTime } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { BlockRow, ChatRow, GuardLogRow, GuardRuleRow, HeldMessage, InboxMessage, InboxRow, Restriction } from "@/services/stayverz/chat";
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

/** The tabs of the Moderation page; anything else is the Held tab. */
export type ModerationView = "" | "muted" | "rules" | "blocked" | "log";
export function moderationView(value: string): ModerationView {
  return value === "muted" || value === "rules" || value === "blocked" || value === "log" ? value : "";
}

const BLOCK_KINDS = ["user", "phone", "email", "visitor"] as const;
const LOG_KINDS = ["contact", "spam", "rate", "mute", "blocked", "report"] as const;
const LOG_ACTIONS = ["blocked", "masked", "held", "released", "removed", "dropped", "muted", "unmuted"] as const;

/** A setting value as text: on / off, or the value itself. */
function settingText(value: unknown, t: I18n["t"]): string {
  if (value === true) return t("admin.guardDesk.on");
  if (value === false) return t("admin.guardDesk.off");
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

export function LiveModeration({
  i18n,
  params,
  held,
  muted,
  rules,
  blocks,
  log,
  canManage,
}: {
  i18n: I18n;
  params: Params;
  held: (Page<HeldMessage> & { counts: Record<string, number> }) | null;
  muted: { items: Restriction[]; counts: Record<string, number> } | null;
  rules: { items: GuardRuleRow[]; settings: { key: string; value: unknown }[] } | null;
  blocks: (Page<BlockRow> & { counts: Record<string, number> }) | null;
  log: (Page<GuardLogRow> & { counts: Record<string, number> }) | null;
  canManage: boolean;
}) {
  const { t, format } = i18n;
  const { when, word } = words(i18n);
  const view = moderationView(param(params, "view"));
  const counts = held?.counts ?? {};
  const views = [
    { value: "", label: t("admin.chatDesk.heldTab"), count: counts.held ?? 0 },
    { value: "muted", label: t("admin.chatDesk.mutedTab"), count: (counts.muted ?? 0) + (counts.warned ?? 0) },
    { value: "rules", label: t("admin.guardDesk.rulesTab") },
    { value: "blocked", label: t("admin.guardDesk.blockedTab") },
    { value: "log", label: t("admin.guardDesk.logTab") },
  ];
  const blockFields = (withTarget: boolean) => [
    ...(withTarget
      ? [
          { name: "kind", label: t("admin.guardDesk.blockKind"), type: "select" as const, required: true, initial: "phone", options: BLOCK_KINDS.map((k) => ({ value: k, label: word("admin.guardDesk.kind", k) })) },
          { name: "value", label: t("admin.guardDesk.blockValue"), type: "text" as const, required: true, helper: t("admin.guardDesk.blockValueHelp") },
        ]
      : []),
    { name: "reason", label: t("admin.guardDesk.blockReason"), type: "text" as const },
    { name: "hours", label: t("admin.guardDesk.blockHours"), type: "number" as const, min: 1, max: 8760, helper: t("admin.guardDesk.blockHoursHelp") },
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

  // ── Rules: what each catches, block / mask, on / off, how often it fired ──
  const catches = (r: GuardRuleRow) => {
    if (r.kind === "keyword" || (r.kind === "off_platform" && r.keywords.length)) return `${word("admin.guardDesk.ruleKind", r.kind)}: ${r.keywords.join(", ")}`;
    if (r.kind === "pattern") return `${word("admin.guardDesk.ruleKind", r.kind)}: ${r.pattern ?? "—"}`;
    return word("admin.guardDesk.ruleKind", r.kind);
  };
  const ruleColumns: Column<GuardRuleRow>[] = [
    {
      key: "name",
      header: t("admin.guardDesk.rule"),
      cell: (r) => (
        <span className="grid gap-0.5">
          <span className="font-semibold text-ink">{r.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-caption text-ink-subtle">{r.code}{r.builtIn ? <Badge tone="neutral">{t("admin.guardDesk.builtIn")}</Badge> : null}</span>
        </span>
      ),
    },
    { key: "catches", header: t("admin.guardDesk.catches"), cell: (r) => <span className="line-clamp-2 text-small text-ink-secondary">{catches(r)}</span>, desktopOnly: true },
    { key: "action", header: t("admin.guardDesk.then"), cell: (r) => <Badge tone={r.action === "block" ? "danger" : "warning"}>{word("admin.guardDesk.ruleAction", r.action)}</Badge> },
    { key: "active", header: t("admin.common.status"), cell: (r) => <Badge tone={r.active ? "success" : "neutral"}>{r.active ? t("admin.guardDesk.on") : t("admin.guardDesk.off")}</Badge> },
    { key: "hits", header: t("admin.guardDesk.hits"), cell: (r) => <span className="grid gap-0.5"><span>{format.number(r.hits30d)}</span>{r.lastHitAt ? <span className="text-caption text-ink-subtle">{when(r.lastHitAt)}</span> : null}</span>, align: "right" },
    { key: "changed", header: t("admin.guardDesk.changed"), cell: (r) => (r.updatedBy ? `${r.updatedBy.displayName ?? "—"} · ${when(r.updatedAt)}` : t("admin.guardDesk.default")), desktopOnly: true },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("admin.moderation.actions"),
            control: true,
            cell: (r: GuardRuleRow) => (
              <span className="flex flex-wrap gap-1">
                <FormDialog
                  action={editRuleAction.bind(null, r.id, r.builtIn, r.kind)}
                  label={t("admin.guardDesk.edit")}
                  title={t("admin.guardDesk.editTitle", { name: r.name })}
                  description={r.builtIn ? t("admin.guardDesk.builtInHelp") : undefined}
                  reason="none"
                  successMessage={t("admin.guardDesk.saved")}
                  fields={[
                    { name: "name", label: t("admin.guardDesk.ruleName"), type: "text", initial: r.name, required: true },
                    { name: "action", label: t("admin.guardDesk.then"), type: "select", initial: r.action, options: [{ value: "block", label: t("admin.guardDesk.ruleAction.block") }, { value: "mask", label: t("admin.guardDesk.ruleAction.mask") }] },
                    { name: "active", label: t("admin.common.status"), type: "select", initial: r.active ? "on" : "off", options: [{ value: "on", label: t("admin.guardDesk.on") }, { value: "off", label: t("admin.guardDesk.off") }] },
                    ...(r.kind === "keyword" || r.kind === "off_platform"
                      ? [{ name: "keywords", label: r.kind === "keyword" ? t("admin.guardDesk.phrases") : t("admin.guardDesk.extraPhrases"), type: "textarea" as const, initial: r.keywords.join("\n"), helper: t("admin.guardDesk.phrasesHelp") }]
                      : []),
                    ...(r.kind === "pattern" ? [{ name: "pattern", label: t("admin.guardDesk.pattern"), type: "text" as const, initial: r.pattern ?? "", helper: t("admin.guardDesk.patternHelp") }] : []),
                  ]}
                />
                <ActionButton action={ruleOnOffAction.bind(null, r.id, !r.active)} label={r.active ? t("admin.guardDesk.switchOff") : t("admin.guardDesk.switchOn")} confirmTitle={r.active ? t("admin.guardDesk.switchOffTitle", { name: r.name }) : t("admin.guardDesk.switchOnTitle", { name: r.name })} reason="none" variant="ghost" successMessage={t("admin.guardDesk.saved")} />
                {r.builtIn ? null : <ActionButton action={deleteRuleAction.bind(null, r.id)} label={t("admin.guardDesk.delete")} confirmTitle={t("admin.guardDesk.deleteTitle", { name: r.name })} reason="none" variant="danger" successMessage={t("admin.guardDesk.deleted")} />}
              </span>
            ),
          },
        ]
      : []),
  ];

  // ── Blocked: who or what, why, by whom, until when ──
  const blockColumns: Column<BlockRow>[] = [
    { key: "who", header: t("admin.guardDesk.blockedWho"), cell: (b) => (b.member ? <TextLink href={`/admin/users/${b.member.id}`}>{b.member.displayName ?? b.value}</TextLink> : <span className="font-medium text-ink">{b.value}</span>) },
    { key: "kind", header: t("admin.common.type"), cell: (b) => word("admin.guardDesk.kind", b.kind) },
    { key: "reason", header: t("admin.guardDesk.blockReason"), cell: (b) => b.reason ?? "—", desktopOnly: true },
    { key: "by", header: t("admin.guardDesk.blockedBy"), cell: (b) => `${b.blockedBy?.displayName ?? "—"} · ${when(b.createdAt)}`, desktopOnly: true },
    { key: "until", header: t("admin.guardDesk.until"), cell: (b) => (b.expiresAt ? when(b.expiresAt) : t("admin.guardDesk.permanent")) },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("admin.moderation.actions"),
            control: true,
            cell: (b: BlockRow) => <ActionButton action={unblockAction.bind(null, b.id)} label={t("admin.guardDesk.unblock")} confirmTitle={t("admin.guardDesk.unblockTitle", { who: b.member?.displayName ?? b.value })} reason="none" variant="secondary" successMessage={t("admin.guardDesk.unblocked")} />,
          },
        ]
      : []),
  ];

  // ── Log: what the guard did, to whom, about what ──
  const logColumns: Column<GuardLogRow>[] = [
    { key: "at", header: t("admin.guardDesk.when"), cell: (e) => when(e.createdAt) },
    { key: "what", header: t("admin.guardDesk.what"), cell: (e) => <span className="font-medium text-ink">{word("admin.chatDesk.flag", e.kind)} · {word("admin.chatDesk.action", e.action)}</span> },
    { key: "who", header: t("admin.chatDesk.sender"), cell: (e) => (e.member ? <TextLink href={`/admin/users/${e.member.id}`}>{e.member.displayName ?? "—"}</TextLink> : e.visitor ? <span>{t("admin.chatDesk.visitor")} · {e.visitor}</span> : "—") },
    { key: "excerpt", header: t("admin.chatDesk.message"), cell: (e) => <span className="line-clamp-2 text-small text-ink-secondary">{e.excerpt ?? "—"}</span>, desktopOnly: true },
    { key: "rules", header: t("admin.guardDesk.why"), cell: (e) => [e.rules.join(", "), e.score !== null ? t("admin.guardDesk.score", { score: e.score.toFixed(2) }) : ""].filter(Boolean).join(" · ") || "—", desktopOnly: true },
    { key: "reviewed", header: t("admin.guardDesk.reviewedBy"), cell: (e) => e.reviewedBy?.displayName ?? "—", desktopOnly: true },
    { key: "chat", header: "", cell: (e) => (e.conversationId ? <TextLink href={`/admin/support/conversations/${e.conversationId}`}>{t("admin.guardDesk.openChat")}</TextLink> : null), desktopOnly: true },
  ];
  const logCounts = log?.counts ?? {};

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
                  {canManage ? (
                    <span className="flex flex-wrap gap-1">
                      <ActionButton action={unmuteAction.bind(null, r.userId)} label={t("admin.chatDesk.unmute")} confirmTitle={t("admin.chatDesk.unmuteTitle", { name: r.displayName ?? "" })} confirmBody={t("admin.chatDesk.unmuteBody")} reason="none" successMessage={t("admin.chatDesk.unmuted")} />
                      <FormDialog action={blockMemberAction.bind(null, r.userId)} label={t("admin.guardDesk.block")} title={t("admin.guardDesk.blockMemberTitle", { name: r.displayName ?? "" })} description={t("admin.guardDesk.blockMemberHelp")} fields={blockFields(false)} reason="none" variant="secondary" successMessage={t("admin.guardDesk.blocked")} />
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : view === "rules" && rules ? (
        <div className="grid gap-6">
          <Panel
            title={t("admin.guardDesk.rulesTitle")}
            description={t("admin.guardDesk.rulesHelp")}
            actions={
              canManage ? (
                <FormDialog
                  action={addRuleAction}
                  label={t("admin.guardDesk.addRule")}
                  title={t("admin.guardDesk.addRule")}
                  description={t("admin.guardDesk.addRuleHelp")}
                  reason="none"
                  variant="primary"
                  successMessage={t("admin.guardDesk.saved")}
                  fields={[
                    { name: "name", label: t("admin.guardDesk.ruleName"), type: "text", required: true },
                    { name: "code", label: t("admin.guardDesk.code"), type: "text", required: true, helper: t("admin.guardDesk.codeHelp") },
                    { name: "kind", label: t("admin.guardDesk.catches"), type: "select", initial: "keyword", options: [{ value: "keyword", label: t("admin.guardDesk.ruleKind.keyword") }, { value: "pattern", label: t("admin.guardDesk.ruleKind.pattern") }] },
                    { name: "keywords", label: t("admin.guardDesk.phrases"), type: "textarea", helper: t("admin.guardDesk.phrasesHelp") },
                    { name: "pattern", label: t("admin.guardDesk.pattern"), type: "text", helper: t("admin.guardDesk.patternHelp") },
                    { name: "action", label: t("admin.guardDesk.then"), type: "select", initial: "block", options: [{ value: "block", label: t("admin.guardDesk.ruleAction.block") }, { value: "mask", label: t("admin.guardDesk.ruleAction.mask") }] },
                  ]}
                />
              ) : null
            }
            flush
          >
            <DataTable page={{ items: rules.items, total: rules.items.length, page: 1, pageSize: Math.max(rules.items.length, 1) }} columns={ruleColumns} rowKey={(r) => r.id} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.guardDesk.noRules")} />
          </Panel>
          <div className="grid gap-6 wide:grid-cols-2">
            {canManage ? <GuardTester /> : null}
            <Panel title={t("admin.guardDesk.settingsTitle")} description={t("admin.guardDesk.settingsHelp")}>
              <dl className="grid gap-2 text-small">
                {rules.settings.map((s) => (
                  <div key={s.key} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-2 last:border-0">
                    <dt><TextLink href={`/admin/settings/${settingSlug(s.key)}`}>{word("admin.guardDesk.setting", s.key.replace(/^chat\./, ""))}</TextLink></dt>
                    <dd className="font-medium text-ink">{settingText(s.value, t)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
        </div>
      ) : view === "blocked" && blocks ? (
        <>
          <ListToolbar
            placeholder={t("admin.guardDesk.blockSearch")}
            filters={[{ name: "kind", label: t("admin.guardDesk.anyKind"), options: BLOCK_KINDS.map((k) => ({ value: k, label: `${word("admin.guardDesk.kind", k)} (${blocks.counts[k] ?? 0})` })) }]}
          />
          {canManage ? (
            <div className="mb-4 flex justify-end">
              <FormDialog action={blockAction} label={t("admin.guardDesk.block")} title={t("admin.guardDesk.blockTitle")} description={t("admin.guardDesk.blockHelp")} fields={blockFields(true)} reason="none" variant="primary" successMessage={t("admin.guardDesk.blocked")} />
            </div>
          ) : null}
          <DataTable page={blocks} columns={blockColumns} rowKey={(b) => b.id} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.guardDesk.noBlocks")} />
        </>
      ) : view === "log" && log ? (
        <>
          <ListToolbar
            placeholder={t("admin.guardDesk.logSearch")}
            filters={[
              { name: "kind", label: t("admin.guardDesk.anyKind"), options: LOG_KINDS.map((k) => ({ value: k, label: `${word("admin.chatDesk.flag", k)} (${logCounts[k] ?? 0})` })) },
              { name: "action", label: t("admin.guardDesk.anyAction"), options: LOG_ACTIONS.map((a) => ({ value: a, label: word("admin.chatDesk.action", a) })) },
            ]}
          />
          <DataTable page={log} columns={logColumns} rowKey={(e) => e.id} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.guardDesk.noLog")} />
        </>
      ) : held ? (
        <DataTable page={held} columns={heldColumns} rowKey={(m) => m.id} pathname="/admin/support/moderation" params={params} emptyTitle={t("admin.chatDesk.noHeld")} />
      ) : null}
    </>
  );
}
