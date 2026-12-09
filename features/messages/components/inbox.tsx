"use client";

import { ChevronLeft, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ChatThread, ThreadSummary } from "@/types/messages";
import { useMessages } from "@/hooks/use-messages";

interface InboxProps {
  threads: ThreadSummary[];
  thread: ChatThread | null;
  /** On mobile the list and the chat are separate views; `showChat` picks the chat. */
  showChat: boolean;
  useDraft: boolean;
}

/** Inbox and one chat (handoff 06.1). Assistant drafts are teal and never sent without the host. */
export function Inbox({ threads, thread, showChat, useDraft }: InboxProps) {
  const [query, setQuery] = useState("");
  const draft = thread?.messages.find((message) => message.from === "assistant-draft") ?? null;
  const { messages, send: sendText, pending } = useMessages(thread?.id ?? null, thread?.messages ?? []);
  const [text, setText] = useState(useDraft && draft ? draft.text : "");
  const { notify } = useToast();
  const t = useT();

  const visible = threads.filter((item) => `${item.name} ${item.preview}`.toLowerCase().includes(query.trim().toLowerCase()));

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!thread || !text.trim() || pending) return;
    void sendText(text.trim()).then((result) => {
      if (!result.ok) return notify({ tone: "error", message: result.message });
      setText("");
      notify({ tone: "success", message: t("messages.sent") });
    });
  };

  return (
    <div className="mt-6 overflow-hidden rounded-tile border border-border bg-surface desktop:grid desktop:grid-cols-[300px_minmax(0,1fr)]">
      <div className={cn("border-border desktop:block desktop:border-r", showChat ? "hidden" : "block")}>
        <div className="p-3">
          <label className="flex h-9 items-center gap-2 rounded-sm bg-surface-subtle px-3">
            <Search className="size-4 text-ink-subtle" aria-hidden="true" />
            <span className="sr-only">{t("messages.search")}</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("messages.search")}
              className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-subtle"
            />
          </label>
        </div>
        <ul className="pb-2">
          {visible.map((item) => {
            const active = item.id === thread?.id;
            return (
              <li key={item.id}>
                <Link
                  href={`/host/messages?thread=${item.id}`}
                  aria-current={active ? "true" : undefined}
                  className={cn("flex gap-3 px-3 py-2.5 transition-colors", active ? "desktop:bg-primary-tint" : "hover:bg-surface-subtle")}
                >
                  <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-tint text-small font-semibold text-teal-strong">
                    {item.avatar ? <Image src={item.avatar} alt="" fill sizes="36px" className="object-cover" /> : item.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-body text-ink">{item.name}</span>
                      <span className="shrink-0 text-small text-ink-subtle">{item.time}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-small text-ink-subtle">{item.preview}</span>
                  </span>
                </Link>
              </li>
            );
          })}
          {visible.length === 0 ? <li className="px-4 py-6 text-center text-small text-ink-subtle">{t("messages.noMatches")}</li> : null}
        </ul>
      </div>

      {thread ? (
        <section
          className={cn("min-h-[320px] flex-col p-4 desktop:flex desktop:px-5", showChat ? "flex" : "hidden")}
          aria-label={t("messages.chatWith", { name: thread.name })}
        >
          <Link href="/host/messages" className="mb-3 inline-flex items-center gap-1 text-[14px] text-ink-subtle desktop:hidden">
            <ChevronLeft className="size-4" aria-hidden="true" />
            {t("messages.inbox")}
          </Link>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[16px] font-semibold text-ink">{thread.name}</p>
              <p className="text-small text-ink-subtle">{thread.subtitle}</p>
            </div>
            {thread.priceLink ? (
              <Link href={thread.priceLink.href} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
                {thread.priceLink.label}
              </Link>
            ) : null}
          </div>
          <div className="mt-3 flex flex-1 flex-col gap-3">
            {messages.map((message) =>
              message.from === "assistant-draft" ? (
                <div key={message.id} className="rounded-tile bg-teal-tint px-3.5 py-3">
                  <p className="text-small font-medium text-teal">{t("messages.draftFromAssistant")}</p>
                  <p className="mt-1 text-body text-ink">{message.text}</p>
                </div>
              ) : (
                <p
                  key={message.id}
                  className={cn(
                    "max-w-[85%] rounded-tile px-3.5 py-2.5 text-body",
                    message.from === "host" ? "ml-auto bg-primary-tint text-ink" : "w-fit bg-surface-subtle text-ink",
                  )}
                >
                  {message.text}
                </p>
              ),
            )}
          </div>
          <form onSubmit={send} className="mt-3 flex items-center gap-2 rounded-tile border border-border py-2 pl-4 pr-2">
            <label htmlFor="reply" className="sr-only">
              {t("messages.writeReply")}
            </label>
            <input
              id="reply"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t("messages.writeReplyPlaceholder")}
              maxLength={2000}
              className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="submit"
              disabled={pending || !text.trim()}
              className="h-8 shrink-0 rounded-sm bg-primary px-4 text-[14px] font-semibold text-primary-foreground disabled:bg-primary/60"
            >
              {t("messages.send")}
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
