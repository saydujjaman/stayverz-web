"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

/*
 * File: components/admin/global-search.tsx — the top bar's search (admin console).
 *
 * Why: staff find any user, booking, listing, invoice, article or ticket from every page. Typing and pressing
 * Enter opens /admin/search?q=…. Web Sprint 17 (redesign): ⌘K (Mac) or Ctrl K (Windows) jumps to the box from
 * anywhere, as the design shows; "/" still works when not typing in another box.
 */
export function GlobalSearch() {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      // ⌘K / Ctrl K: from anywhere, even while typing elsewhere
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
        return;
      }
      if (event.key === "/" && !typing) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className="relative hidden w-full min-w-0 sm:block sm:max-w-xs wide:max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        const text = query.trim();
        if (text.length >= 2) router.push(`/admin/search?q=${encodeURIComponent(text)}`);
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
      <label htmlFor="admin-global-search" className="sr-only">{t("admin.search.label")}</label>
      <input
        ref={input}
        id="admin-global-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("admin.search.placeholder")}
        className="h-9 w-full rounded-control border border-border/80 bg-surface-subtle/80 pl-9 pr-12 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-subtle hover:border-border-strong focus:border-ink/40 focus:bg-surface focus:ring-4 focus:ring-ink/5"
        maxLength={120}
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-border bg-surface px-1.5 text-caption text-ink-subtle" aria-hidden="true">⌘K</kbd>
    </form>
  );
}
