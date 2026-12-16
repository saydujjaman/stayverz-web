"use client";

import { Lock, Send, ShieldAlert, StickyNote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AiAssistButton } from "@/components/admin/ai-assist";
import { SelectField } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ConversationAccess, SupportTicket, TicketMessage } from "@/types/admin";
import { addTicketNoteAction, moderateMessageAction, openConversationAction, replyConversationAction, replyTicketAction, updateTicketAction } from "../actions";

function when(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}

function Thread({ messages, locale, note = false }: { messages: TicketMessage[]; locale: string; note?: boolean }) {
  return (
    <ol className="grid gap-3">
      {messages.map((message) => (
        <li key={message.id} className={cn("max-w-[85%] rounded-card px-4 py-3", note ? "bg-warning-tint" : message.fromStaff ? "ml-auto bg-teal-tint" : "bg-surface-subtle")}>
          <p className="text-caption font-semibold text-ink">{message.authorName}</p>
          <p className="mt-1 whitespace-pre-wrap text-[14px] leading-6 text-ink-secondary">{message.body}</p>
          <p className="mt-1 text-caption text-ink-subtle">{when(message.at, locale)}</p>
        </li>
      ))}
    </ol>
  );
}

function Composer({ placeholder, label, icon, onSend }: { placeholder: string; label: string; icon: React.ReactNode; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!text.trim()) return;
        setPending(true);
        if (await onSend(text.trim())) setText("");
        setPending(false);
      }}
    >
      <label className="sr-only" htmlFor={label}>{placeholder}</label>
      {/* web Sprint 14: the AI icon rewrites or writes the reply before it is sent */}
      <AiAssistButton targetId={label} field="support" />
      <textarea id={label} rows={2} value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} className={cn(controlClasses(false), "h-auto flex-1 py-2.5")} maxLength={4000} />
      <Button type="submit" loading={pending} leadingIcon={icon} disabled={!text.trim()}>{label}</Button>
    </form>
  );
}

export function TicketWorkspace({ ticket, messages, notes, staff, canManage }: { ticket: SupportTicket; messages: TicketMessage[]; notes: TicketMessage[]; staff: { id: string; name: string }[]; canManage: boolean }) {
  const { t, language } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const update = useAction(updateTicketAction);
  const send = async (action: typeof replyTicketAction, text: string, done: string) => {
    const outcome = await action(ticket.id, text);
    if (!outcome.ok) {
      notify({ tone: "error", message: outcome.message });
      return false;
    }
    notify({ tone: "success", message: done });
    router.refresh();
    return true;
  };
  const change = async (patch: Parameters<typeof updateTicketAction>[1]) => {
    const outcome = await update.run(ticket.id, patch);
    if (outcome.ok) {
      notify({ tone: "success", message: t("admin.support.updated") });
      router.refresh();
    } else notify({ tone: "error", message: outcome.message });
  };
  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_320px]">
      <section className="grid gap-4 rounded-card border border-border/80 bg-surface shadow-card p-5">
        <Thread messages={messages} locale={language.dateLocale} />
        {canManage ? <Composer placeholder={t("admin.support.replyPlaceholder")} label={t("admin.support.sendReply")} icon={<Send className="size-4" aria-hidden="true" />} onSend={(text) => send(replyTicketAction, text, t("admin.support.replySent"))} /> : null}
      </section>
      <aside className="grid content-start gap-6">
        <section className="grid gap-4 rounded-card border border-border/80 bg-surface shadow-card p-5">
          <SelectField label={t("admin.common.status")} value={ticket.status} disabled={!canManage || update.pending} onChange={(event) => change({ status: (["open", "pending", "resolved", "closed"] as const).find((item) => item === event.target.value) })} options={(["open", "pending", "resolved", "closed"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))} />
          <SelectField label={t("admin.support.priority")} value={ticket.priority} disabled={!canManage || update.pending} onChange={(event) => change({ priority: (["low", "normal", "high", "urgent"] as const).find((item) => item === event.target.value) })} options={(["low", "normal", "high", "urgent"] as const).map((value) => ({ value, label: t(`admin.priority.${value}`) }))} />
          <SelectField label={t("admin.support.assignee")} value={ticket.assigneeId ?? ""} disabled={!canManage || update.pending} onChange={(event) => change({ assigneeId: event.target.value || null })} options={[{ value: "", label: t("admin.support.unassigned") }, ...staff.map((member) => ({ value: member.id, label: member.name }))]} />
        </section>
        <section className="grid gap-3 rounded-card border border-border/80 bg-surface shadow-card p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold"><StickyNote className="size-4 text-warning" aria-hidden="true" />{t("admin.support.internalNotes")}</h2>
          <p className="text-caption text-ink-subtle">{t("admin.support.notesHelp")}</p>
          {notes.length ? <Thread messages={notes} locale={language.dateLocale} note /> : null}
          {canManage ? <Composer placeholder={t("admin.support.notePlaceholder")} label={t("admin.support.addNote")} icon={<StickyNote className="size-4" aria-hidden="true" />} onSend={(text) => send(addTicketNoteAction, text, t("admin.support.noteAdded"))} /> : null}
        </section>
      </aside>
    </div>
  );
}

/** Private messages stay hidden until the admin states a reason; the access is logged. */
export function ConversationViewer({ conversationId, canAccess }: { conversationId: string; canAccess: boolean }) {
  const { t, language } = useI18n();
  const { notify } = useToast();
  const [reason, setReason] = useState("");
  const [access, setAccess] = useState<ConversationAccess | null>(null);
  const open = useAction(openConversationAction);
  if (!canAccess) {
    return <p className="rounded-card border border-border/80 bg-surface shadow-card p-6 text-small text-ink-subtle">{t("admin.support.privatePermission")}</p>;
  }
  if (!access) {
    return (
      <section className="mx-auto max-w-lg rounded-card border border-border/80 bg-surface shadow-card p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-warning-tint text-warning" aria-hidden="true"><Lock className="size-5" /></span>
        <h2 className="mt-4 text-h3">{t("admin.support.privateTitle")}</h2>
        <p className="mt-1 text-small text-ink-subtle">{t("admin.support.privateBody")}</p>
        <form
          className="mt-4 grid gap-3 text-left"
          onSubmit={async (event) => {
            event.preventDefault();
            const outcome = await open.run(conversationId, reason);
            if (outcome.ok) setAccess(outcome.data);
          }}
        >
          <label className="text-small font-semibold" htmlFor="access-reason">{t("admin.actions.reasonRequired")}</label>
          <textarea id="access-reason" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className={cn(controlClasses(false), "h-auto py-2.5")} maxLength={500} />
          {open.error ? <p role="alert" className="text-small text-danger">{open.error}</p> : null}
          <Button type="submit" loading={open.pending} disabled={reason.trim().length < 5} leadingIcon={<ShieldAlert className="size-4" aria-hidden="true" />}>{t("admin.support.openConversation")}</Button>
        </form>
      </section>
    );
  }
  return (
    <section className="grid gap-4 rounded-card border border-border/80 bg-surface shadow-card p-5">
      <p className="rounded-tile bg-warning-tint px-4 py-2 text-caption text-warning">{t("admin.support.accessLogged")}</p>
      <ol className="grid gap-3">
        {access.messages.map((message) => (
          <li key={message.id} className={cn("max-w-[85%] rounded-card px-4 py-3", message.sender === "support" ? "mx-auto bg-teal-tint" : message.sender === "host" ? "ml-auto bg-primary-tint" : "bg-surface-subtle", message.hidden && "opacity-60 outline-dashed outline-1 outline-ink-disabled")}>
            <p className="text-caption font-semibold text-ink">{message.senderName} · {t(`admin.support.sender.${message.sender}`)}</p>
            <p className={cn("mt-1 whitespace-pre-wrap text-[14px] leading-6 text-ink-secondary", message.hidden && "line-through")}>{message.body}</p>
            {message.flags.length ? (
              <p className="mt-1 flex flex-wrap gap-1">
                {message.flags.map((flag) => <span key={flag} className="rounded-[5px] bg-warning-tint px-1.5 py-0.5 text-caption font-medium text-warning">{t(`admin.moderation.flag.${flag}`)}</span>)}
              </p>
            ) : null}
            <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-ink-subtle">
              <span>{when(message.at, language.dateLocale)}</span>
              {message.hidden ? <span className="font-medium text-ink-secondary">{t("admin.moderation.hiddenLabel")}</span> : null}
              {message.sender !== "support" ? (
                <button
                  type="button"
                  className="font-semibold text-primary hover:underline"
                  onClick={async () => {
                    const outcome = await moderateMessageAction(conversationId, message.id, !message.hidden, reason);
                    if (!outcome.ok) {
                      notify({ tone: "error", message: outcome.message });
                      return;
                    }
                    setAccess((current) => (current ? { ...current, messages: current.messages.map((item) => (item.id === message.id ? { ...item, hidden: !message.hidden } : item)) } : current));
                    notify({ tone: "success", message: t(message.hidden ? "admin.moderation.restored" : "admin.moderation.hidden") });
                  }}
                >
                  {t(message.hidden ? "admin.moderation.restore" : "admin.moderation.hide")}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <Composer
        placeholder={t("admin.support.replyAsSupport")}
        label={t("admin.support.sendReply")}
        icon={<Send className="size-4" aria-hidden="true" />}
        onSend={async (text) => {
          const outcome = await replyConversationAction(conversationId, text, reason);
          if (!outcome.ok) {
            notify({ tone: "error", message: outcome.message });
            return false;
          }
          setAccess((current) => (current ? { ...current, messages: [...current.messages, outcome.data] } : current));
          return true;
        }}
      />
    </section>
  );
}
