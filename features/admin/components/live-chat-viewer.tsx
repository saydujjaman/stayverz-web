"use client";

/*
 * File: features/admin/components/live-chat-viewer.tsx — reading one guest–host chat on the Stayverz API (web Sprint 9).
 *
 * Why: guest–host chats are private. Staff may read one (for a dispute, a support case, a safety report) but must
 * say why first; the API writes the reason into the audit log with the look. Until then this shows only a lock and a
 * reason box — no names, no text. After opening it shows who is in the chat, the booking and listing, every message
 * (what an unsent message said, held and removed ones marked), the message guard's log for the chat, and — when the
 * platform setting chat.admin_can_post is on — a box to write into the chat as Stayverz.
 *
 * Server actions: openChatAction, postChatAction (features/admin/chat-live-actions.ts).
 */
import { Lock, Send, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { ChatMessage, ChatView } from "@/services/stayverz/chat";
import { openChatAction, postChatAction } from "../chat-live-actions";

/** Date and time in Dhaka for a message or event. */
function when(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}

/** Bubble placement: guest left, host right, staff and system centred. */
const BUBBLE: Record<string, string> = {
  guest: "bg-surface-subtle",
  host: "ml-auto bg-primary-tint",
  staff: "mx-auto bg-teal-tint",
  ai: "bg-surface-subtle",
  system: "mx-auto bg-transparent text-center",
};

export function LiveChatViewer({ conversationId, canRead }: { conversationId: string; canRead: boolean }) {
  const { t, language } = useI18n();
  const { notify } = useToast();
  const [reason, setReason] = useState("");
  const [view, setView] = useState<ChatView | null>(null);
  const [draft, setDraft] = useState("");
  const open = useAction(openChatAction);
  const post = useAction(postChatAction);
  const tr = (key: string, fallback: string) => t(key as MessageKey) || fallback;

  if (!canRead) {
    return <p className="rounded-card border border-border/80 bg-surface p-6 text-small text-ink-subtle shadow-card">{t("admin.chatDesk.noReadPermission")}</p>;
  }

  // ── the lock: a reason before anything is shown ──
  if (!view) {
    return (
      <section className="mx-auto max-w-lg rounded-card border border-border/80 bg-surface p-6 text-center shadow-card">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-warning-tint text-warning" aria-hidden="true"><Lock className="size-5" /></span>
        <h2 className="mt-4 text-h3">{t("admin.chatDesk.lockedTitle")}</h2>
        <p className="mt-1 text-small text-ink-subtle">{t("admin.chatDesk.lockedBody")}</p>
        <form
          className="mt-4 grid gap-3 text-left"
          onSubmit={async (event) => {
            event.preventDefault();
            const outcome = await open.run(conversationId, reason);
            if (outcome.ok) setView(outcome.data);
          }}
        >
          <label className="text-small font-semibold" htmlFor="chat-reason">{t("admin.chatDesk.whyOpen")}</label>
          <textarea id="chat-reason" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className={cn(controlClasses(false), "h-auto py-2.5")} maxLength={300} placeholder={t("admin.chatDesk.whyOpenExample")} />
          {open.error ? <p role="alert" className="text-small text-danger">{open.fieldErrors.reason ?? open.error}</p> : null}
          <Button type="submit" loading={open.pending} disabled={reason.trim().length < 5} leadingIcon={<ShieldAlert className="size-4" aria-hidden="true" />}>{t("admin.chatDesk.openChat")}</Button>
        </form>
      </section>
    );
  }

  const name = (m: ChatMessage) =>
    m.side === "ai" ? t("admin.desk.assistant") : m.side === "staff" ? `${m.sender?.displayName ?? "Stayverz"} · Stayverz` : m.sender?.displayName ?? "—";
  const sideLabel = (side: string) => tr(`admin.chatDesk.side.${side}`, side);

  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="grid content-start gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
        <p className="rounded-tile bg-warning-tint px-4 py-2 text-caption text-warning">{t("admin.chatDesk.logged", { reason: view.reason })}</p>
        {view.messages.length === 0 ? <p className="text-small text-ink-subtle">{t("admin.desk.noMessages")}</p> : (
          <ol className="grid gap-3">
            {view.messages.map((m) => (
              <li key={m.id} className={cn("max-w-[85%] rounded-tile px-3.5 py-2.5 text-small", BUBBLE[m.side] ?? BUBBLE.guest, (m.removed || m.held) && "outline-dashed outline-1 outline-warning")}>
                {m.side === "system" ? null : <p className="mb-0.5 text-caption font-semibold text-ink-secondary">{name(m)} · {sideLabel(m.side)}</p>}
                <p className={cn("whitespace-pre-line text-ink", m.side === "system" && "text-caption text-ink-subtle", m.removed && "line-through opacity-70")}>
                  {m.body ?? (m.cardType ? t("admin.chatDesk.card", { type: m.cardType }) : m.hasFile ? t("admin.desk.attachment") : "—")}
                </p>
                <p className="mt-1 flex flex-wrap gap-x-2 text-caption text-ink-subtle">
                  <span>{when(m.createdAt, language.dateLocale)}</span>
                  {m.unsent ? <span className="font-medium text-ink-secondary">{t("admin.chatDesk.unsentByWriter")}</span> : null}
                  {m.held ? <span className="font-medium text-warning">{t("admin.chatDesk.heldFor", { reason: m.heldReason ?? "—" })}</span> : null}
                  {m.removed ? <span className="font-medium text-danger">{t("admin.chatDesk.removed")}</span> : null}
                  {m.masked ? <span>{t("admin.chatDesk.masked")}</span> : null}
                  {m.visibleTo ? <span>{t("admin.chatDesk.onlyFor", { side: sideLabel(m.visibleTo) })}</span> : null}
                </p>
              </li>
            ))}
          </ol>
        )}
        {view.canPost ? (
          <form
            className="grid gap-2 border-t border-border pt-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const outcome = await post.run(conversationId, draft);
              if (!outcome.ok) return;
              notify({ tone: "success", message: t("admin.chatDesk.posted") });
              // show it straight away; reopening would log another look
              setView((current) => (current ? { ...current, messages: [...current.messages, { id: `local-${Date.now()}`, side: "staff", sender: { id: "", displayName: t("admin.chatDesk.you") }, kind: "text", body: draft.trim(), cardType: null, hasFile: false, visibleTo: null, held: false, heldReason: null, masked: false, unsent: false, removed: false, createdAt: new Date().toISOString() }] } : current));
              setDraft("");
            }}
          >
            <label className="text-small font-semibold" htmlFor="chat-post">{t("admin.chatDesk.postLabel")}</label>
            <p className="text-caption text-ink-subtle">{t("admin.chatDesk.postHelp")}</p>
            <textarea id="chat-post" rows={3} value={draft} onChange={(event) => setDraft(event.target.value)} className={cn(controlClasses(false), "h-auto py-2.5")} maxLength={4000} />
            {post.error ? <p role="alert" className="text-small text-danger">{post.error}</p> : null}
            <Button type="submit" loading={post.pending} disabled={!draft.trim()} leadingIcon={<Send className="size-4" aria-hidden="true" />} className="justify-self-end">{t("admin.chatDesk.post")}</Button>
          </form>
        ) : (
          <p className="border-t border-border pt-3 text-caption text-ink-subtle">{t("admin.chatDesk.postOff")}</p>
        )}
      </section>

      <div className="grid content-start gap-6">
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-h3">{t("admin.chatDesk.about")}</h2>
          <dl className="mt-3 grid gap-3 text-small">
            <div><dt className="text-caption text-ink-subtle">{t("admin.common.guest")}</dt><dd>{view.guest ? <Link className="font-semibold text-primary hover:underline" href={`/admin/users/${view.guest.id}`}>{view.guest.displayName ?? "—"}</Link> : "—"}</dd></div>
            <div><dt className="text-caption text-ink-subtle">{t("admin.common.host")}</dt><dd>{view.host ? <Link className="font-semibold text-primary hover:underline" href={`/admin/users/${view.host.id}`}>{view.host.displayName ?? "—"}</Link> : "—"}</dd></div>
            {view.listing ? <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.listing")}</dt><dd><Link className="text-primary hover:underline" href={`/admin/listings/${view.listing.id}`}>{view.listing.title}</Link></dd></div> : null}
            {view.booking ? (
              <div>
                <dt className="text-caption text-ink-subtle">{t("admin.common.reservation")}</dt>
                <dd><Link className="text-primary hover:underline" href={`/admin/reservations/${view.booking.id}`}>{view.booking.code}</Link> · {tr(`admin.status.${view.booking.status}`, view.booking.status)} · {view.booking.checkIn} – {view.booking.checkOut}</dd>
              </div>
            ) : (
              <div><dt className="text-caption text-ink-subtle">{t("admin.common.type")}</dt><dd>{t("admin.chatDesk.kind.inquiry")}</dd></div>
            )}
            <div>
              <dt className="text-caption text-ink-subtle">{t("admin.support.participants")}</dt>
              <dd className="grid gap-0.5">
                {view.participants.map((p) => <span key={p.userId}>{p.displayName ?? "—"} · {tr(`admin.chatDesk.role.${p.role}`, p.role)}{p.leftAt ? ` · ${t("admin.chatDesk.left")}` : ""}</span>)}
              </dd>
            </div>
          </dl>
        </section>
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-h3">{t("admin.chatDesk.guardLog")}</h2>
          <p className="mt-1 text-caption text-ink-subtle">{t("admin.chatDesk.guardLogHelp")}</p>
          {view.guardEvents.length === 0 ? <p className="mt-3 text-small text-ink-subtle">{t("admin.chatDesk.noGuardEvents")}</p> : (
            <ol className="mt-3 grid gap-2">
              {view.guardEvents.map((e) => (
                <li key={e.id} className="rounded-tile bg-surface-subtle px-3 py-2 text-small">
                  <p className="font-semibold text-ink">{tr(`admin.chatDesk.flag.${e.kind}`, e.kind)} · {tr(`admin.chatDesk.action.${e.action}`, e.action)}</p>
                  {e.excerpt ? <p className="mt-0.5 text-ink-secondary">“{e.excerpt}”</p> : null}
                  <p className="mt-0.5 text-caption text-ink-subtle">{when(e.createdAt, language.dateLocale)}{e.rules.length ? ` · ${e.rules.join(", ")}` : ""}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
