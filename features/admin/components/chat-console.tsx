"use client";

import { ArrowLeft, CalendarCheck2, CalendarDays, ChevronDown, ChevronUp, ExternalLink, Flag, FlagOff, History, House, ImageIcon, Info, Lock, MessageSquareOff, MessagesSquare, NotebookPen, Paperclip, RefreshCw, Search, Send, ShieldCheck, Sparkles, Unlock, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { AiAssistButton } from "@/components/admin/ai-assist";
import { ActionMenu, type ActionMenuItem } from "@/components/admin/action-menu";
import { Avatar } from "@/components/admin/avatar";
import { Switch } from "@/components/admin/form-controls";
import { SideSheet } from "@/components/admin/side-sheet";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { moderateConversationAction, moderateMessageAction } from "@/features/admin/actions";
import { addChatNoteAction, chatHistoryAction, loadInboxAction, openChatAction, pollChatAction, resolveReportAction, sendSupportMessageAction, setInterventionAction, setMessagingAction, simulateIncomingAction } from "@/features/admin/chat-actions";
import { useI18n, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { AuditEntry, ChatFilter, ChatInboxItem, ConversationMessage, ConversationSummary } from "@/types/admin";

const FILTERS: ChatFilter[] = ["all", "unread", "host", "guest", "provider", "flagged", "suspended"];

type ModAction = { kind: "flag" | "clear" | "suspend" | "restore" | "resolve" } | { kind: "hide" | "show"; messageId: string };
/** A message the admin sent that the server has not confirmed yet. */
type Outgoing = ConversationMessage & { state: "sending" };

const kindOf = (chat: ConversationSummary) => chat.kind ?? "booking";
const titleOf = (chat: ConversationSummary) => (chat.party ? chat.party.name : `${chat.hostName} • ${chat.guestName}`);
const merge = (current: ConversationMessage[], incoming: ConversationMessage[]) => [...current, ...incoming.filter((item) => !current.some((known) => known.id === item.id))];

/** Host and guest avatars overlapped, or the single party of a support chat. */
function Pair({ chat, size = "md" }: { chat: ConversationSummary; size?: "sm" | "md" }) {
  if (chat.party) {
    return (
      <span className="relative shrink-0">
        <Avatar name={chat.party.name} size={size} />
        <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-teal text-white ring-2 ring-surface" aria-hidden="true"><ShieldCheck className="size-2.5" /></span>
      </span>
    );
  }
  return (
    <span className={cn("relative shrink-0", size === "md" ? "h-11 w-[52px]" : "h-9 w-11")} aria-hidden="true">
      <Avatar name={chat.guestName} size={size === "md" ? "sm" : "xs"} ring className="absolute left-0 top-0" />
      <Avatar name={chat.hostName} size={size === "md" ? "sm" : "xs"} ring className="absolute bottom-0 right-0" />
    </span>
  );
}

function RoleChip({ role }: { role: "host" | "guest" | "provider" | "support" }) {
  const t = useT();
  const tone = role === "host" ? "bg-primary-tint text-primary-strong" : role === "guest" ? "bg-teal-tint text-teal-strong" : role === "support" ? "bg-ink text-white" : "bg-warning-tint text-warning";
  return <span className={cn("inline-flex h-[18px] shrink-0 items-center rounded-full px-1.5 text-[10px] font-semibold", tone)}>{t(`admin.chat.role.${role}`)}</span>;
}

/** Wraps search hits in <mark>; the current hit gets a stronger colour. */
function highlight(text: string, query: string, currentHit: boolean): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let index = lower.indexOf(needle);
  while (index !== -1) {
    parts.push(text.slice(from, index));
    parts.push(<mark key={index} className={cn("rounded-[2px] px-0.5", currentHit ? "bg-primary text-white" : "bg-warning-tint text-ink")}>{text.slice(index, index + needle.length)}</mark>);
    from = index + needle.length;
    index = lower.indexOf(needle, from);
  }
  parts.push(text.slice(from));
  return parts;
}

export function ChatConsole({ initial, canRead, canManage, isMock }: { initial: ChatInboxItem[]; canRead: boolean; canManage: boolean; isMock: boolean }) {
  const t = useT();
  const { format, language } = useI18n();
  const { notify } = useToast();
  const [inbox, setInbox] = useState(initial);
  const [filter, setFilter] = useState<ChatFilter>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chat, setChat] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [needle, setNeedle] = useState("");
  const [hit, setHit] = useState(0);
  const [mode, setMode] = useState<"support" | "note">("note");
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [panel, setPanel] = useState<"history" | "notes" | null>(null);
  const [modAction, setModAction] = useState<ModAction | null>(null);
  const [modReason, setModReason] = useState("");
  const [details, setDetails] = useState<ConversationMessage | null>(null);
  const [history, setHistory] = useState<AuditEntry[]>([]);
  const [pending, start] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const scrollArea = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  // Messages already loaded per conversation, so switching back is instant.
  const cache = useRef(new Map<string, ConversationMessage[]>());
  const request = useRef(0);
  const tempId = useRef(0);

  const time = useCallback((iso: string) => new Intl.DateTimeFormat(language.dateLocale, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)), [language.dateLocale]);
  const day = useCallback((iso: string) => new Intl.DateTimeFormat(language.dateLocale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(iso)), [language.dateLocale]);
  const ago = useCallback(
    (iso: string) => {
      const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
      const rtf = new Intl.RelativeTimeFormat(language.dateLocale, { numeric: "auto", style: "short" });
      if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
      if (Math.abs(minutes) < 60 * 24) return rtf.format(Math.round(minutes / 60), "hour");
      if (Math.abs(minutes) < 60 * 24 * 7) return rtf.format(Math.round(minutes / 1440), "day");
      return new Intl.DateTimeFormat(language.dateLocale, { day: "numeric", month: "short", timeZone: "Asia/Dhaka" }).format(new Date(iso));
    },
    [language.dateLocale],
  );

  const refreshInbox = useCallback(async () => {
    const outcome = await loadInboxAction(q, filter);
    if (outcome.ok) setInbox(outcome.data);
  }, [q, filter]);

  useEffect(() => {
    const timer = setTimeout(() => void refreshInbox(), 250);
    return () => clearTimeout(timer);
  }, [refreshInbox]);

  const showMessages = useCallback((id: string, next: ConversationMessage[]) => {
    cache.current.set(id, next);
    setMessages(next);
  }, []);

  // Mock realtime: poll the open conversation and the inbox.
  const latest = messages[messages.length - 1]?.at;
  useEffect(() => {
    const timer = setInterval(async () => {
      void refreshInbox();
      if (!openId || !canRead || loading) return;
      const ticket = request.current;
      const outcome = await pollChatAction(openId, latest ?? new Date(0).toISOString());
      // Ignore a reply for a conversation the admin has since left.
      if (!outcome.ok || request.current !== ticket) return;
      setChat((current) => (current && current.id === outcome.data.conversation.id ? { ...current, ...outcome.data.conversation } : current));
      if (outcome.data.messages.length) setMessages((current) => {
        const next = merge(current, outcome.data.messages);
        cache.current.set(openId, next);
        return next;
      });
    }, 4000);
    return () => clearInterval(timer);
  }, [openId, canRead, loading, latest, refreshInbox]);

  const scrollToEnd = useCallback(() => {
    const area = scrollArea.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, []);

  useEffect(() => {
    if (!searchOpen) scrollToEnd();
  }, [messages.length, outgoing.length, openId, loading, searchOpen, scrollToEnd]);

  const thread = useMemo(() => messages.filter((message) => !message.internal), [messages]);
  const notes = useMemo(() => messages.filter((message) => message.internal === true), [messages]);
  const term = needle.trim();
  const hits = useMemo(() => (term.length < 2 ? [] : thread.filter((message) => message.sender !== "system" && message.body.toLowerCase().includes(term.toLowerCase())).map((message) => message.id)), [thread, term]);
  useEffect(() => {
    const id = hits[hit];
    if (id) document.getElementById(`msg-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [hit, hits]);

  /** Shows the conversation at once (cached messages if any) and loads the latest in the background. */
  const open = async (item: ChatInboxItem) => {
    request.current += 1;
    const ticket = request.current;
    setError(null);
    setPanel(null);
    setSearchOpen(false);
    setNeedle("");
    setOutgoing([]);
    setDraft("");
    setFiles([]);
    setOpenId(item.id);
    setChat(item);
    setMode(item.intervention ? "support" : "note");
    const cached = cache.current.get(item.id);
    setMessages(cached ?? []);
    setInbox((current) => current.map((entry) => (entry.id === item.id ? { ...entry, unread: 0 } : entry)));
    if (!canRead) return;
    setLoading(!cached);
    const outcome = await openChatAction(item.id);
    if (request.current !== ticket) return;
    setLoading(false);
    if (!outcome.ok) {
      setError(outcome.message);
      return;
    }
    setChat({ ...item, ...outcome.data.conversation });
    showMessages(item.id, outcome.data.messages);
  };

  const close = () => {
    request.current += 1;
    setOpenId(null);
  };

  const replaceChat = (next: ConversationSummary) => {
    setChat((current) => (current ? { ...current, ...next } : next));
    setInbox((current) => current.map((entry) => (entry.id === next.id ? { ...entry, ...next } : entry)));
  };

  const pull = async (id: string) => {
    const updates = await pollChatAction(id, new Date(0).toISOString());
    if (!updates.ok) return;
    replaceChat(updates.data.conversation);
    showMessages(id, updates.data.messages);
  };

  const toggleIntervention = () =>
    chat &&
    start(async () => {
      const outcome = await setInterventionAction(chat.id, !chat.intervention);
      if (!outcome.ok) return setError(outcome.message);
      replaceChat(outcome.data);
      setMode(outcome.data.intervention ? "support" : "note");
      notify({ tone: "success", message: t(outcome.data.intervention ? "admin.chat.interventionOnDone" : "admin.chat.interventionOffDone") });
      await pull(chat.id);
    });

  const send = async () => {
    if (!chat || (!draft.trim() && !files.length) || (mode === "support" && !chat.intervention)) return;
    const body = draft.trim();
    const attached = files;
    const asNote = mode === "note";
    tempId.current += 1;
    const temp: Outgoing = {
      id: `out-${tempId.current}`,
      sender: "support",
      senderName: t("admin.chat.supportName"),
      body,
      at: new Date().toISOString(),
      hidden: false,
      flags: [],
      state: "sending",
      ...(asNote ? { internal: true } : {}),
      ...(attached.length ? { attachments: attached.map((file) => ({ name: file.name, kind: file.type.startsWith("image/") ? ("image" as const) : ("file" as const), url: null, size: file.size })) } : {}),
    };
    setError(null);
    setDraft("");
    setFiles([]);
    if (asNote) setPanel("notes");
    else setOutgoing((current) => [...current, temp]);
    const outcome = asNote ? await addChatNoteAction(chat.id, body) : await sendSupportMessageAction(chat.id, body, attached.map((file) => ({ name: file.name, size: file.size, image: file.type.startsWith("image/") })));
    setOutgoing((current) => current.filter((item) => item.id !== temp.id));
    if (!outcome.ok) {
      setError(outcome.message);
      setDraft(body);
      setFiles(attached);
      return;
    }
    setMessages((current) => {
      const next = merge(current, [outcome.data]);
      cache.current.set(chat.id, next);
      return next;
    });
    composer.current?.focus();
  };

  const runModeration = () => {
    if (!chat || !modAction) return;
    const reason = modReason.trim();
    start(async () => {
      setError(null);
      const action = modAction;
      const outcome =
        action.kind === "hide" || action.kind === "show" ? await moderateMessageAction(chat.id, action.messageId, action.kind === "hide", reason)
        : action.kind === "flag" ? await moderateConversationAction(chat.id, "flagged", reason)
        : action.kind === "clear" ? await moderateConversationAction(chat.id, "active", reason)
        : action.kind === "resolve" ? await resolveReportAction(chat.id, reason)
        : await setMessagingAction(chat.id, action.kind === "suspend", reason);
      if (!outcome.ok) return setError(outcome.message);
      notify({ tone: "success", message: t("admin.actions.saved") });
      setModAction(null);
      setModReason("");
      void refreshInbox();
      await pull(chat.id);
    });
  };

  const showHistory = () =>
    chat &&
    start(async () => {
      const outcome = await chatHistoryAction(chat.id);
      if (outcome.ok) {
        setHistory(outcome.data);
        setPanel("history");
      }
    });

  const systemText = (message: ConversationMessage, current: ConversationSummary) => {
    if (message.body === "intervention_on") return t("admin.chat.systemOn");
    if (message.body === "intervention_off") return t("admin.chat.systemOff");
    const booking = current.booking;
    if (!booking) return t("admin.chat.systemBookingPlain");
    const values = { guests: format.number(booking.guests), from: format.date(booking.checkIn, "dayMonth"), to: format.date(booking.checkOut, "dayMonth") };
    return t(message.body === "booking_requested" ? "admin.chat.systemBookingRequested" : "admin.chat.systemBookingConfirmed", values);
  };

  const unreadTotal = inbox.reduce((sum, item) => sum + (item.unread ? 1 : 0), 0);
  const iconButton = "relative flex size-9 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint";

  // ------------------------------------------------------------- inbox

  const list = (
    <aside className={cn("min-h-0 flex-col bg-surface desktop:flex desktop:border-r desktop:border-border", openId ? "hidden" : "flex")} aria-label={t("admin.chat.inbox")}>
      <div className="grid gap-3 border-b border-border px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[18px] font-semibold leading-6 text-ink">
              {t("admin.chat.inbox")}
              {unreadTotal ? <span className="inline-flex h-5 items-center rounded-full bg-primary px-2 text-[11px] font-bold text-white">{t("admin.chat.newCount", { count: format.number(unreadTotal) })}</span> : null}
            </h2>
            <p className="text-caption text-ink-secondary">{t("admin.chat.conversationCount", { count: format.number(inbox.length) })}</p>
          </div>
          <button type="button" onClick={() => startRefresh(() => refreshInbox())} aria-label={t("admin.chat.refresh")} title={t("admin.chat.refresh")} className={iconButton}>
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
          </button>
        </div>
        <label className="relative block">
          <span className="sr-only">{t("admin.chat.searchInbox")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("admin.chat.searchInbox")} className="h-10 w-full rounded-control border border-border bg-surface-subtle pl-9 pr-3 text-small text-ink outline-none transition-colors placeholder:text-ink-subtle focus:border-ink focus:bg-surface focus:ring-[3px] focus:ring-primary-tint" />
        </label>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label={t("admin.chat.filters")}>
          {FILTERS.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={filter === item} onClick={() => setFilter(item)} className={cn("h-7 shrink-0 rounded-full px-3 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint", filter === item ? "bg-ink text-white" : "bg-surface-subtle text-ink-secondary hover:text-ink")}>
              {t(`admin.chat.filter.${item}`)}
            </button>
          ))}
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {inbox.map((item) => {
          const active = openId === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => void open(item)}
                aria-current={active ? "true" : undefined}
                className={cn("relative flex w-full items-start gap-3 border-b border-border/60 px-4 py-3 text-left transition-colors hover:bg-[#FAFAFA] focus-visible:bg-surface-subtle focus-visible:outline-none", active && "bg-primary-tint/50 hover:bg-primary-tint/50", item.unread && !active && "bg-[#FFFBF8]")}
              >
                {active ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" /> : null}
                <Pair chat={item} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-small text-ink", item.unread ? "font-bold" : "font-semibold")}>{titleOf(item)}</span>
                    <span className={cn("shrink-0 text-[11px] tabular-nums", item.unread ? "font-semibold text-primary-strong" : "text-ink-subtle")}>{ago(item.lastMessageAt)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-small", item.unread ? "text-ink" : "text-ink-secondary")}>{item.preview ? `${item.previewSender === "support" ? `${t("admin.chat.you")}: ` : ""}${item.preview}` : t("admin.chat.previewHidden")}</span>
                    {item.unread ? <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{format.number(item.unread)}</span> : null}
                  </span>
                  <span className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1">
                    {item.party ? <RoleChip role={item.party.role} /> : <span className="inline-flex h-[18px] items-center rounded-full bg-surface-subtle px-1.5 text-[10px] font-medium text-ink-secondary">{t(`admin.chat.kind.${kindOf(item)}`)}</span>}
                    {item.bookingCode ? <span className="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-primary-tint px-1.5 text-[10px] font-semibold text-primary-strong"><CalendarCheck2 className="size-2.5" aria-hidden="true" />{item.bookingCode}</span> : null}
                    {item.listingTitle ? <span className="inline-flex h-[18px] min-w-0 max-w-[150px] items-center gap-0.5 rounded-full bg-surface-subtle px-1.5 text-[10px] text-ink-secondary"><House className="size-2.5 shrink-0" aria-hidden="true" /><span className="truncate">{item.listingTitle}</span></span> : null}
                    {item.status === "flagged" ? <span className="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-danger-tint px-1.5 text-[10px] font-semibold text-danger"><Flag className="size-2.5" aria-hidden="true" />{t("admin.status.flagged")}</span> : null}
                    {item.messagingSuspended ? <span className="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-warning-tint px-1.5 text-[10px] font-semibold text-warning"><Lock className="size-2.5" aria-hidden="true" />{t("admin.chat.suspendedChip")}</span> : null}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {inbox.length === 0 ? (
          <li className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <MessagesSquare className="size-8 text-ink-disabled" aria-hidden="true" />
            <span className="text-small text-ink-subtle">{t("admin.chat.emptyInbox")}</span>
          </li>
        ) : null}
      </ul>
    </aside>
  );

  // ------------------------------------------------------------- conversation

  const menuItems = (current: ConversationSummary): ActionMenuItem[] => {
    const items: ActionMenuItem[] = [];
    if (canManage) {
      items.push(current.status === "flagged" ? { kind: "button", label: t("admin.chat.clearFlag"), icon: <FlagOff aria-hidden="true" />, onSelect: () => setModAction({ kind: "clear" }) } : { kind: "button", label: t("admin.chat.flagConversation"), icon: <Flag aria-hidden="true" />, onSelect: () => setModAction({ kind: "flag" }) });
      items.push(current.messagingSuspended ? { kind: "button", label: t("admin.chat.restoreMessaging"), icon: <Unlock aria-hidden="true" />, onSelect: () => setModAction({ kind: "restore" }) } : { kind: "button", label: t("admin.chat.suspendMessaging"), icon: <MessageSquareOff aria-hidden="true" />, tone: "danger", onSelect: () => setModAction({ kind: "suspend" }) });
      if (current.flags.includes("reported")) items.push({ kind: "button", label: t("admin.chat.resolveReport"), icon: <ShieldCheck aria-hidden="true" />, onSelect: () => setModAction({ kind: "resolve" }) });
    }
    items.push({ kind: "button", label: t("admin.chat.history"), icon: <History aria-hidden="true" />, onSelect: showHistory });
    items.push({ kind: "separator", id: "links" });
    if (current.party && current.party.role !== "provider") items.push({ kind: "link", label: t("admin.chat.viewProfile", { name: current.party.name }), href: `/admin/users/${current.party.id}`, icon: <UserRound aria-hidden="true" /> });
    if (current.guestId && !current.party) items.push({ kind: "link", label: t("admin.chat.viewProfile", { name: current.guestName }), href: `/admin/users/${current.guestId}`, icon: <UserRound aria-hidden="true" /> });
    if (current.hostId && !current.party) items.push({ kind: "link", label: t("admin.chat.viewProfile", { name: current.hostName }), href: `/admin/users/${current.hostId}`, icon: <UserRound aria-hidden="true" /> });
    if (current.booking) {
      items.push({ kind: "link", label: t("admin.chat.viewListing"), href: `/admin/listings/${current.booking.listingId}`, icon: <House aria-hidden="true" /> });
      items.push({ kind: "link", label: t("admin.chat.viewReservation"), href: `/admin/reservations/${current.booking.reservationId}`, icon: <CalendarCheck2 aria-hidden="true" /> });
    }
    return items;
  };

  const conversation = chat ? (
    <section className={cn("min-h-0 flex-col bg-[#F7F7F8]", openId ? "fixed inset-0 z-50 flex h-dvh desktop:static desktop:z-auto desktop:h-auto" : "hidden desktop:flex")} aria-label={titleOf(chat)}>
      <header className="shrink-0 border-b border-border bg-surface pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-2 px-2 py-2 desktop:gap-3 desktop:px-4">
          <button type="button" className={cn(iconButton, "size-10 desktop:hidden")} onClick={close} aria-label={t("admin.chat.back")}><ArrowLeft className="size-5" aria-hidden="true" /></button>
          <Pair chat={chat} />
          <div className="min-w-0 flex-1">
            {chat.party ? (
              <p className="flex min-w-0 items-center gap-1.5"><span className="truncate text-small font-semibold text-ink">{chat.party.name}</span><RoleChip role={chat.party.role} /></p>
            ) : (
              <p className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                <Link href={`/admin/users/${chat.guestId}`} className="truncate text-small font-semibold text-ink hover:underline">{chat.guestName}</Link><RoleChip role="guest" />
                <span className="text-ink-subtle" aria-hidden="true">&amp;</span>
                <Link href={`/admin/users/${chat.hostId}`} className="truncate text-small font-semibold text-ink hover:underline">{chat.hostName}</Link><RoleChip role="host" />
              </p>
            )}
            <p className="flex min-w-0 items-center gap-1.5 text-caption text-ink-secondary">
              {chat.listingTitle ? <><House className="size-3 shrink-0" aria-hidden="true" /><span className="truncate">{chat.listingTitle}</span></> : <span className="truncate">{t(`admin.chat.kind.${kindOf(chat)}`)}</span>}
              {chat.bookingCode ? (
                <Link href={chat.booking ? `/admin/reservations/${chat.booking.reservationId}` : `/admin/reservations?q=${chat.bookingCode}`} className="shrink-0 font-semibold text-primary-strong hover:underline">· {chat.bookingCode}</Link>
              ) : null}
            </p>
          </div>
          {canRead ? (
            <label className={cn("hidden h-8 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-2.5 sm:flex", chat.intervention ? "border-teal/40 bg-teal-tint text-teal-strong" : "border-border text-ink-secondary")}>
              <span className="text-caption font-semibold">{t(chat.intervention ? "admin.chat.intervening" : "admin.chat.intervene")}</span>
              <Switch size="sm" checked={chat.intervention === true} onChange={toggleIntervention} disabled={pending} label={t("admin.chat.intervention")} />
            </label>
          ) : null}
          <button type="button" onClick={() => setSearchOpen(!searchOpen)} aria-pressed={searchOpen} aria-label={t("admin.chat.searchConversation")} title={t("admin.chat.searchConversation")} className={cn(iconButton, searchOpen && "bg-surface-subtle text-ink")}><Search className="size-4" aria-hidden="true" /></button>
          {canRead ? (
            <button type="button" onClick={() => setPanel(panel === "notes" ? null : "notes")} aria-pressed={panel === "notes"} aria-label={t("admin.chat.notesTitle")} title={t("admin.chat.notesTitle")} className={cn(iconButton, panel === "notes" && "bg-warning-tint text-warning")}>
              <NotebookPen className="size-4" aria-hidden="true" />
              {notes.length ? <span className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-warning text-[9px] font-bold text-white">{format.number(notes.length)}</span> : null}
            </button>
          ) : null}
          <ActionMenu label={t("admin.chat.moreActions")} items={menuItems(chat)} />
        </div>
        {canRead ? (
          <div className="flex items-center justify-between gap-2 border-t border-border/70 px-3 py-1.5 sm:hidden">
            <span className={cn("text-caption font-semibold", chat.intervention ? "text-teal-strong" : "text-ink-secondary")}>{t(chat.intervention ? "admin.chat.intervening" : "admin.chat.intervene")}</span>
            <Switch size="sm" checked={chat.intervention === true} onChange={toggleIntervention} disabled={pending} label={t("admin.chat.intervention")} />
          </div>
        ) : null}
      </header>

      {chat.intervention ? <p className="flex shrink-0 items-center gap-2 border-b border-teal/20 bg-teal-tint/70 px-4 py-1.5 text-caption font-medium text-teal-strong"><ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />{t("admin.chat.interventionBanner")}</p> : null}
      {chat.messagingSuspended ? <p className="flex shrink-0 items-center justify-center gap-1.5 border-b border-warning/20 bg-warning-tint px-3 py-1.5 text-caption font-medium text-warning"><Lock className="size-3.5" aria-hidden="true" />{t("admin.chat.suspendedNotice")}</p> : null}

      {searchOpen ? (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-border bg-surface px-3 py-2">
          <Search className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          <input
            autoFocus
            value={needle}
            onChange={(event) => {
              setNeedle(event.target.value);
              setHit(0);
            }}
            placeholder={t("admin.chat.searchConversation")}
            className="h-9 min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-ink-subtle"
            onKeyDown={(event) => {
              if (event.key === "Enter" && hits.length) setHit((hit + (event.shiftKey ? hits.length - 1 : 1)) % hits.length);
              if (event.key === "Escape") {
                setSearchOpen(false);
                setNeedle("");
              }
            }}
          />
          <span className="shrink-0 text-caption text-ink-secondary tabular-nums" aria-live="polite">{term.length >= 2 ? (hits.length ? `${format.number(hit + 1)} / ${format.number(hits.length)}` : t("admin.chat.noHits")) : ""}</span>
          <button type="button" disabled={!hits.length} onClick={() => setHit((hit + hits.length - 1) % hits.length)} aria-label={t("admin.chat.previousHit")} className={cn(iconButton, "size-8 disabled:opacity-40")}><ChevronUp className="size-4" aria-hidden="true" /></button>
          <button type="button" disabled={!hits.length} onClick={() => setHit((hit + 1) % hits.length)} aria-label={t("admin.chat.nextHit")} className={cn(iconButton, "size-8 disabled:opacity-40")}><ChevronDown className="size-4" aria-hidden="true" /></button>
          <button type="button" onClick={() => { setSearchOpen(false); setNeedle(""); }} aria-label={t("admin.chat.closeSearch")} className={cn(iconButton, "size-8")}><X className="size-4" aria-hidden="true" /></button>
        </div>
      ) : null}

      {panel === "notes" ? (
        <div className="max-h-[38%] shrink-0 overflow-y-auto border-b border-warning/30 bg-[#FFFBF0] px-3 py-3 desktop:px-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-small font-semibold text-warning"><Lock className="size-3.5" aria-hidden="true" />{t("admin.chat.notesTitle")}</h3>
            <button type="button" onClick={() => setPanel(null)} aria-label={t("admin.chat.close")} className={cn(iconButton, "size-7")}><X className="size-3.5" aria-hidden="true" /></button>
          </div>
          <p className="mb-2 text-caption text-ink-secondary">{t("admin.chat.notesHelp")}</p>
          <ol className="grid gap-2">
            {notes.map((note) => (
              <li key={note.id} className="rounded-tile border border-warning/25 bg-surface px-3 py-2 text-small text-ink">
                <span className="whitespace-pre-wrap break-words">{note.body}</span>
                <span className="mt-1 block text-caption text-ink-subtle">{`${note.senderName} · ${day(note.at)} ${time(note.at)}`}</span>
              </li>
            ))}
            {notes.length === 0 ? <li className="text-caption text-ink-subtle">{t("admin.chat.noNotes")}</li> : null}
          </ol>
        </div>
      ) : null}

      {panel === "history" ? (
        <div className="max-h-56 shrink-0 overflow-y-auto border-b border-border bg-surface px-3 py-3 desktop:px-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-small font-semibold text-ink">{t("admin.chat.history")}</h3>
            <button type="button" onClick={() => setPanel(null)} aria-label={t("admin.chat.close")} className={cn(iconButton, "size-7")}><X className="size-3.5" aria-hidden="true" /></button>
          </div>
          <ol className="grid gap-1.5 text-caption">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap gap-x-2 text-ink-secondary">
                <span className="font-medium text-ink">{entry.action.replace("conversation.", "").replaceAll("_", " ")}</span>
                <span>{entry.actor.name}</span>
                <span>{`${day(entry.at)} ${time(entry.at)}`}</span>
                {entry.reason ? <span className="w-full text-ink-subtle">{entry.reason}</span> : null}
              </li>
            ))}
            {history.length === 0 ? <li className="text-ink-subtle">{t("admin.chat.noHistory")}</li> : null}
          </ol>
        </div>
      ) : null}

      <div ref={scrollArea} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 desktop:px-6">
        {!canRead ? <p className="mx-auto max-w-sm rounded-card bg-surface p-4 text-center text-small text-ink-secondary">{t("admin.chat.metadataOnly")}</p> : null}
        {canRead && loading ? (
          <div className="grid gap-3" aria-busy="true" aria-label={t("admin.chat.loading")}>
            {[60, 40, 72, 52].map((width, index) => <div key={width} className={cn("h-10 animate-pulse rounded-[16px] bg-border/60", index % 2 ? "ml-auto" : "")} style={{ width: `${width}%` }} />)}
          </div>
        ) : null}
        {canRead && !loading && thread.length === 0 && outgoing.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <MessagesSquare className="size-8 text-ink-disabled" aria-hidden="true" />
            <p className="text-small text-ink-subtle">{t("admin.chat.emptyConversation")}</p>
          </div>
        ) : null}
        {!loading ? (
          <ol className="mx-auto grid max-w-[860px] gap-1">
            {[...thread, ...outgoing].map((message, index, all) => {
              const date = day(message.at);
              const separator = index === 0 || date !== day(all[index - 1]!.at) ? (
                <li className="my-3 flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[11px] font-medium text-ink-subtle">{date}</span>
                  <span className="h-px flex-1 bg-border" />
                </li>
              ) : null;
              if (message.sender === "system") {
                return (
                  <Fragment key={message.id}>
                    {separator}
                    <li className="my-1.5 flex justify-center">
                      <button type="button" onClick={() => setDetails(message)} title={t("admin.chat.messageDetails")} className="inline-flex max-w-[90%] items-center gap-1.5 rounded-full bg-[#ECECEE] px-3.5 py-1.5 text-caption text-ink-secondary transition-colors hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint">
                        {message.body.startsWith("booking_") ? <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" /> : <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{systemText(message, chat)}</span>
                        <span className="shrink-0 text-ink-subtle">· {time(message.at)}</span>
                      </button>
                    </li>
                  </Fragment>
                );
              }
              // Guests (and other parties) on the left; hosts and Stayverz Support on the right.
              const right = message.sender === "host" || message.sender === "support";
              const support = message.sender === "support";
              const sending = "state" in message;
              const current = hits[hit] === message.id;
              const matched = hits.includes(message.id);
              const continued = index > 0 && all[index - 1]!.sender === message.sender && !separator;
              return (
                <Fragment key={message.id}>
                  {separator}
                  <li id={`msg-${message.id}`} className={cn("group flex items-end gap-2", right ? "justify-end" : "justify-start", !continued && "mt-2")}>
                    {!right ? <span className="mb-5 hidden w-7 shrink-0 sm:block">{!continued ? <Avatar name={message.senderName} size="xs" /> : null}</span> : null}
                    <div className={cn("flex max-w-[85%] flex-col desktop:max-w-[68%]", right ? "items-end" : "items-start", message.hidden && "opacity-60")}>
                      {!continued ? (
                        <p className={cn("mb-1 flex items-center gap-1.5 px-1 text-[11px] font-semibold", support ? "text-teal-strong" : "text-ink-secondary")}>
                          {support ? <><ShieldCheck className="size-3.5" aria-hidden="true" />{t("admin.chat.supportName")}</> : <>{message.senderName}<RoleChip role={message.sender === "host" ? "host" : message.sender === "provider" ? "provider" : "guest"} /></>}
                          {message.hidden ? <span className="rounded-[4px] bg-danger-tint px-1 text-danger">{t("admin.chat.hidden")}</span> : null}
                        </p>
                      ) : null}
                      <div className={cn("flex items-center gap-1", right ? "flex-row-reverse" : "flex-row")}>
                        <div
                          className={cn(
                            "rounded-[18px] px-3.5 py-2 text-small shadow-[0_1px_1px_rgba(16,24,40,0.05)] transition-shadow",
                            support ? "rounded-br-[6px] bg-teal text-white" : right ? "rounded-br-[6px] bg-[#FDEEE7] text-ink" : "rounded-bl-[6px] border border-border bg-surface text-ink",
                            matched && "ring-2 ring-warning/60",
                            current && "ring-2 ring-primary",
                          )}
                        >
                          {message.body ? <p className="whitespace-pre-wrap break-words leading-5">{highlight(message.body, term.length >= 2 ? term : "", current)}</p> : null}
                          {message.attachments?.map((file) =>
                            file.kind === "image" ? (
                              <span key={file.name} className={cn("mt-1.5 flex w-52 max-w-full flex-col overflow-hidden rounded-[12px] border", support ? "border-white/25" : "border-border")}>
                                <span className={cn("flex h-28 items-center justify-center", support ? "bg-white/15" : "bg-surface-subtle")}><ImageIcon className="size-7 opacity-60" aria-hidden="true" /></span>
                                <span className={cn("flex items-center gap-1 truncate px-2 py-1 text-[11px]", support ? "text-white/90" : "text-ink-secondary")}>{file.name}<span className="opacity-70">· {t("admin.chat.mockFile")}</span></span>
                              </span>
                            ) : (
                              <span key={file.name} className={cn("mt-1.5 flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-caption", support ? "bg-white/15 text-white" : "bg-surface-subtle text-ink-secondary")}><Paperclip className="size-3" aria-hidden="true" />{`${file.name} · ${format.number(Math.max(1, Math.round(file.size / 1024)))} KB`}<span className="opacity-75">({t("admin.chat.mockFile")})</span></span>
                            ),
                          )}
                        </div>
                        {!sending ? (
                          <button type="button" onClick={() => setDetails(message)} aria-label={t("admin.chat.messageDetails")} title={t("admin.chat.messageDetails")} className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-subtle opacity-0 transition hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100">
                            <Info className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                      <p className={cn("mt-0.5 flex items-center gap-1.5 px-1 text-[11px] text-ink-subtle", right ? "justify-end" : "justify-start")}>
                        {message.flags.length ? <Flag className="size-3 text-danger" aria-label={message.flags.map((flag) => t(`admin.moderation.flag.${flag}`)).join(", ")} /> : null}
                        {sending ? <span className="italic">{t("admin.chat.sending")}</span> : time(message.at)}
                      </p>
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        ) : null}
      </div>

      {error ? <p role="alert" className="shrink-0 bg-danger-tint px-3 py-1.5 text-small text-danger">{error}</p> : null}

      {canRead ? (
        <footer className="shrink-0 border-t border-border bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 desktop:px-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-surface-subtle p-0.5" role="group" aria-label={t("admin.chat.composerMode")}>
              <button type="button" disabled={!chat.intervention} onClick={() => setMode("support")} aria-pressed={mode === "support"} title={!chat.intervention ? t("admin.chat.needIntervention") : undefined} className={cn("inline-flex h-7 items-center gap-1 rounded-full px-3 text-caption font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40", mode === "support" ? "bg-teal text-white shadow-sm" : "text-ink-secondary hover:text-ink")}><ShieldCheck className="size-3.5" aria-hidden="true" />{t("admin.chat.asSupport")}</button>
              <button type="button" onClick={() => setMode("note")} aria-pressed={mode === "note"} className={cn("inline-flex h-7 items-center gap-1 rounded-full px-3 text-caption font-semibold transition-colors", mode === "note" ? "bg-warning text-white shadow-sm" : "text-ink-secondary hover:text-ink")}><Lock className="size-3.5" aria-hidden="true" />{t("admin.chat.internalNote")}</button>
            </div>
            <span className="text-caption text-ink-subtle">{!chat.intervention && mode === "note" ? t("admin.chat.monitorOnly") : mode === "note" ? t("admin.chat.noteHint") : t("admin.chat.supportHint")}</span>
            {isMock ? <button type="button" onClick={() => start(async () => { const outcome = await simulateIncomingAction(chat.id); if (!outcome.ok) setError(outcome.message); })} className="ml-auto inline-flex items-center gap-1 text-caption text-ink-subtle underline hover:text-ink"><Sparkles className="size-3" aria-hidden="true" />{t("admin.chat.simulate")}</button> : null}
          </div>
          {files.length ? (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {files.map((file) => <li key={file.name} className="flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-caption text-ink-secondary"><Paperclip className="size-3" aria-hidden="true" />{file.name}<button type="button" onClick={() => setFiles(files.filter((item) => item !== file))} aria-label={t("admin.chat.removeFile")} className="rounded-full p-0.5 hover:bg-border"><X className="size-3" aria-hidden="true" /></button></li>)}
            </ul>
          ) : null}
          <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            {mode === "support" ? (
              <>
                <input ref={fileInput} type="file" multiple className="hidden" onChange={(event) => setFiles([...files, ...Array.from(event.target.files ?? [])].filter((file) => file.size <= 10 * 1024 * 1024).slice(0, 5))} />
                <button type="button" onClick={() => fileInput.current?.click()} aria-label={t("admin.chat.attach")} title={t("admin.chat.attach")} className={cn(iconButton, "size-11")}><Paperclip className="size-5" aria-hidden="true" /></button>
              </>
            ) : null}
            <label className="min-w-0 flex-1">
              <span className="sr-only">{t(mode === "support" ? "admin.chat.asSupport" : "admin.chat.internalNote")}</span>
              <textarea
                id="chat-composer"
                ref={composer}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={t(mode === "support" ? "admin.chat.placeholderSupport" : "admin.chat.placeholderNote")}
                className={cn("block max-h-32 min-h-11 w-full resize-none rounded-[22px] border px-4 py-[11px] text-small leading-5 text-ink outline-none transition-colors [field-sizing:content]", mode === "note" ? "border-warning/50 bg-[#FFFBF0] focus:border-warning" : "border-border bg-surface-subtle focus:border-ink focus:bg-surface")}
              />
            </label>
            {/* web Sprint 14: the AI icon rewrites or writes the message before it is sent */}
            <AiAssistButton targetId="chat-composer" field="message" />
            <button type="submit" disabled={outgoing.length > 0 || (!draft.trim() && !files.length) || (mode === "support" && !chat.intervention)} aria-label={t("admin.chat.send")} title={t("admin.chat.sendHint")} className={cn("flex size-11 shrink-0 items-center justify-center rounded-full text-white transition-colors disabled:opacity-40", mode === "note" ? "bg-warning" : "bg-primary hover:bg-primary-strong")}>
              {outgoing.length ? <RefreshCw className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            </button>
          </form>
        </footer>
      ) : null}
    </section>
  ) : (
    <section className="hidden flex-col items-center justify-center gap-3 bg-[#F7F7F8] p-6 text-center desktop:flex">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary" aria-hidden="true"><MessagesSquare className="size-7" /></span>
      <h2 className="text-[18px] font-semibold text-ink">{t("admin.chat.welcomeTitle")}</h2>
      <p className="max-w-sm text-small text-ink-secondary">{t("admin.chat.pick")}</p>
    </section>
  );

  // ------------------------------------------------------------- message details

  const detailRole = details ? (details.sender === "system" ? null : details.sender === "support" ? "support" : details.sender === "host" ? "host" : details.sender === "provider" ? "provider" : "guest") : null;
  const detailUser = chat && details ? (details.sender === "host" ? chat.hostId || (chat.party?.role === "host" ? chat.party.id : "") : details.sender === "guest" ? chat.guestId || (chat.party?.role === "guest" ? chat.party.id : "") : "") : "";
  const detailsSheet = (
    <SideSheet
      open={details !== null}
      onClose={() => setDetails(null)}
      title={t("admin.chat.messageDetails")}
      closeLabel={t("admin.chat.close")}
      footer={
        details && chat ? (
          <>
            {detailUser ? <Link href={`/admin/users/${detailUser}`} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-3 text-small font-semibold text-ink hover:bg-surface-subtle"><UserRound className="size-3.5" aria-hidden="true" />{t("admin.chat.viewUser")}</Link> : null}
            {chat.booking ? <Link href={`/admin/listings/${chat.booking.listingId}`} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-3 text-small font-semibold text-ink hover:bg-surface-subtle"><House className="size-3.5" aria-hidden="true" />{t("admin.chat.viewListing")}</Link> : null}
            {chat.booking ? <Link href={`/admin/reservations/${chat.booking.reservationId}`} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-3 text-small font-semibold text-ink hover:bg-surface-subtle"><CalendarCheck2 className="size-3.5" aria-hidden="true" />{t("admin.chat.viewReservation")}</Link> : null}
          </>
        ) : null
      }
    >
      {details && chat ? (
        <div className="grid gap-4 text-small">
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex h-6 items-center rounded-full bg-surface-subtle px-2.5 text-caption font-semibold text-ink-secondary">{t(`admin.chat.messageType.${details.sender === "system" ? "system" : details.internal ? "note" : details.sender === "support" ? "support" : "message"}`)}</span>
            {details.hidden ? <span className="inline-flex h-6 items-center rounded-full bg-danger-tint px-2.5 text-caption font-semibold text-danger">{t("admin.chat.hidden")}</span> : null}
            {details.flags.map((flag) => <span key={flag} className="inline-flex h-6 items-center gap-1 rounded-full bg-danger-tint px-2.5 text-caption font-semibold text-danger"><Flag className="size-3" aria-hidden="true" />{t(`admin.moderation.flag.${flag}`)}</span>)}
          </div>
          <section className="grid gap-1.5">
            <h3 className="text-caption font-semibold uppercase tracking-[0.04em] text-ink-subtle">{t("admin.chat.content")}</h3>
            <p className="whitespace-pre-wrap break-words rounded-tile border border-border bg-surface-subtle/60 px-3 py-2.5 text-ink">{details.sender === "system" ? systemText(details, chat) : details.body || details.attachments?.map((file) => file.name).join(", ")}</p>
          </section>
          <section className="grid gap-1.5">
            <h3 className="text-caption font-semibold uppercase tracking-[0.04em] text-ink-subtle">{t("admin.chat.sender")}</h3>
            <div className="flex items-center gap-3 rounded-tile border border-border px-3 py-2.5">
              {details.sender === "system" || details.sender === "support" ? <span className="flex size-8 items-center justify-center rounded-full bg-teal-tint text-teal-strong"><ShieldCheck className="size-4" aria-hidden="true" /></span> : <Avatar name={details.senderName} size="sm" />}
              <span className="min-w-0 flex-1 truncate font-semibold text-ink">{details.sender === "system" ? "Stayverz" : details.sender === "support" && !details.internal ? t("admin.chat.supportName") : details.senderName}</span>
              {detailRole ? <RoleChip role={detailRole} /> : null}
            </div>
          </section>
          {chat.booking ? (
            <section className="grid gap-1.5">
              <h3 className="text-caption font-semibold uppercase tracking-[0.04em] text-ink-subtle">{t("admin.chat.reservationTitle")}</h3>
              <div className="grid gap-2 rounded-tile border border-border p-3">
                <Link href={`/admin/listings/${chat.booking.listingId}`} className="flex items-center gap-1 font-semibold text-primary-strong hover:underline"><span className="truncate">{chat.listingTitle}</span><ExternalLink className="size-3 shrink-0" aria-hidden="true" /></Link>
                <p className="text-caption text-ink-secondary">{chat.bookingCode} · {t(`admin.status.${chat.booking.status}`)}</p>
                <dl className="grid grid-cols-2 gap-2">
                  <div className="rounded-[10px] bg-surface-subtle px-2.5 py-2"><dt className="text-caption text-ink-secondary">{t("admin.chat.checkIn")}</dt><dd className="font-semibold text-ink">{format.date(chat.booking.checkIn, "weekdayDayMonth")}</dd></div>
                  <div className="rounded-[10px] bg-surface-subtle px-2.5 py-2"><dt className="text-caption text-ink-secondary">{t("admin.chat.checkOut")}</dt><dd className="font-semibold text-ink">{format.date(chat.booking.checkOut, "weekdayDayMonth")}</dd></div>
                  <div className="rounded-[10px] bg-surface-subtle px-2.5 py-2"><dt className="flex items-center gap-1 text-caption text-ink-secondary"><Users className="size-3" aria-hidden="true" />{t("admin.chat.guestsLabel")}</dt><dd className="font-semibold text-ink">{format.number(chat.booking.guests)}</dd></div>
                  <div className="rounded-[10px] bg-surface-subtle px-2.5 py-2"><dt className="text-caption text-ink-secondary">{t("admin.chat.stay")}</dt><dd className="font-semibold text-ink">{t("admin.chat.nightsCount", { count: format.number(chat.booking.nights) })}</dd></div>
                </dl>
              </div>
            </section>
          ) : null}
          <section className="grid gap-1.5">
            <h3 className="text-caption font-semibold uppercase tracking-[0.04em] text-ink-subtle">{t("admin.chat.timestamps")}</h3>
            <dl className="grid gap-1 rounded-tile border border-border px-3 py-2.5">
              <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.chat.sentAt")}</dt><dd className="text-right text-ink">{`${day(details.at)} · ${time(details.at)}`}</dd></div>
            </dl>
          </section>
          {canManage && details.sender !== "system" && details.sender !== "support" ? (
            <Button size="sm" variant="secondary" onClick={() => { setModAction({ kind: details.hidden ? "show" : "hide", messageId: details.id }); setDetails(null); }}>
              {t(details.hidden ? "admin.chat.showMessage" : "admin.chat.hideMessage")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </SideSheet>
  );

  const moderationDialog = (
    <Dialog
      open={modAction !== null}
      onClose={() => { setModAction(null); setModReason(""); }}
      title={modAction ? t(`admin.chat.actionTitle.${modAction.kind}`) : ""}
      description={t("admin.chat.actionHelp")}
      footer={
        <>
          <Button variant="ghost" onClick={() => { setModAction(null); setModReason(""); }}>{t("admin.chat.cancel")}</Button>
          <Button variant={modAction?.kind === "suspend" ? "danger" : "primary"} loading={pending} disabled={modReason.trim().length < 5} onClick={runModeration}>{t("admin.chat.confirm")}</Button>
        </>
      }
    >
      <div className="mt-4">
        <Input label={t("admin.chat.moderationReason")} value={modReason} onChange={(event) => setModReason(event.target.value)} maxLength={500} helper={t("admin.actions.reasonHelp")} autoFocus />
      </div>
    </Dialog>
  );

  return (
    <>
      <div className="grid h-[calc(100dvh-240px)] min-h-[520px] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-border/80 bg-surface shadow-card shadow-[0_1px_2px_rgba(16,24,40,0.04)] desktop:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
        {list}
        {conversation}
      </div>
      {detailsSheet}
      {moderationDialog}
    </>
  );
}
