"use client";

import { Bookmark, ChevronDown, Search, Trash2, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, useTransition, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

export interface ToolbarFilter {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  /** Allow several values at once; they go in the URL comma-separated. */
  multiple?: boolean;
}

/**
 * Search, filters and date range for a list. Writes them to the URL (page
 * resets), so the server renders the filtered list and links stay shareable.
 */
export function ListToolbar({ placeholder, filters = [], dateRange = false, actions, sort }: { placeholder: string; filters?: ToolbarFilter[]; dateRange?: boolean; actions?: ReactNode; sort?: { label: string; options: { value: string; label: string }[] } }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const id = useId();

  const apply = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    const search = next.toString();
    startTransition(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }));
  };

  useEffect(() => {
    if (query === (params.get("q") ?? "")) return;
    const timer = window.setTimeout(() => apply({ q: query.trim() }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply reads the latest params when the timer fires
  }, [query]);

  const hasFilters = Boolean(params.get("q") || filters.some((filter) => params.get(filter.name)) || params.get("from") || params.get("to"));
  const select = "h-10 cursor-pointer rounded-control border border-border bg-surface px-3 text-small text-ink outline-none transition-colors hover:border-border-strong focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06]";

  return (
    <div className={cn("mb-4 flex flex-col gap-3 wide:flex-row wide:items-center", pending && "opacity-80")} aria-busy={pending}>
      <div className="relative min-w-0 flex-1 wide:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
        <label htmlFor={`${id}-q`} className="sr-only">{placeholder}</label>
        <input
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-control border border-border bg-surface pl-9 pr-3 text-small text-ink outline-none transition-colors placeholder:text-ink-subtle hover:border-border-strong focus:border-ink/40 focus:ring-4 focus:ring-ink/[0.06]"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((filter) =>
          filter.multiple ? (
            <MultiFilter key={filter.name} filter={filter} value={params.get(filter.name) ?? ""} onChange={(value) => apply({ [filter.name]: value })} />
          ) : (
          <label key={filter.name} className="flex items-center">
            <span className="sr-only">{filter.label}</span>
            <select value={params.get(filter.name) ?? ""} onChange={(event) => apply({ [filter.name]: event.target.value })} className={select}>
              <option value="">{filter.label}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          ),
        )}
        {sort ? (
          <label className="flex items-center gap-2">
            <span className="text-small text-ink-subtle">{sort.label}</span>
            <select
              value={params.get("sort") ? `${params.get("sort")}:${params.get("dir") === "asc" ? "asc" : "desc"}` : (sort.options[0]?.value ?? "")}
              onChange={(event) => {
                const [field = "", dir = "desc"] = event.target.value.split(":");
                apply({ sort: field, dir });
              }}
              className={select}
            >
              {sort.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {dateRange ? (
          <div className="flex items-center gap-1.5">
            <label className="sr-only" htmlFor={`${id}-from`}>{t("admin.filters.from")}</label>
            <input id={`${id}-from`} type="date" value={params.get("from") ?? ""} onChange={(event) => apply({ from: event.target.value })} className={select} />
            <span className="text-small text-ink-subtle">–</span>
            <label className="sr-only" htmlFor={`${id}-to`}>{t("admin.filters.to")}</label>
            <input id={`${id}-to`} type="date" value={params.get("to") ?? ""} onChange={(event) => apply({ to: event.target.value })} className={select} />
          </div>
        ) : null}
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              apply(Object.fromEntries(["q", "from", "to", ...filters.map((filter) => filter.name)].map((key) => [key, ""])));
            }}
            className="inline-flex h-10 items-center gap-1 rounded-sm px-3 text-small font-medium text-ink-secondary hover:bg-surface"
          >
            <X className="size-4" aria-hidden="true" />
            {t("admin.filters.clear")}
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-2 wide:ml-auto">
        <SavedFilters pathname={pathname} current={params.toString()} onApply={(search) => startTransition(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }))} />
        {actions}
      </div>
    </div>
  );
}

function MultiFilter({ filter, value, onChange }: { filter: ToolbarFilter; value: string; onChange: (value: string) => void }) {
  const t = useT();
  const chosen = value ? value.split(",") : [];
  const toggle = (option: string, on: boolean) => onChange((on ? [...chosen, option] : chosen.filter((item) => item !== option)).join(","));
  return (
    <details className="group relative">
      <summary className="flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-small shadow-card hover:border-border-strong text-ink [&::-webkit-details-marker]:hidden">
        {filter.label}
        {chosen.length ? <span className="rounded-full bg-ink px-1.5 text-caption font-semibold text-white">{chosen.length}</span> : null}
        <ChevronDown className="size-4 text-ink-subtle" aria-hidden="true" />
      </summary>
      <fieldset className="absolute left-0 z-30 mt-1 grid min-w-52 gap-1 rounded-tile border border-border/80 bg-surface p-2 shadow-popover">
        <legend className="sr-only">{filter.label}</legend>
        {filter.options.map((option) => (
          <label key={option.value} className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-small text-ink hover:bg-surface-subtle">
            <input type="checkbox" checked={chosen.includes(option.value)} onChange={(event) => toggle(option.value, event.target.checked)} className="size-4 accent-primary" />
            {option.label}
          </label>
        ))}
        {chosen.length ? (
          <button type="button" onClick={() => onChange("")} className="mt-1 rounded-sm px-2 py-1.5 text-left text-small font-medium text-ink-secondary hover:bg-surface-subtle">
            {t("admin.filters.clear")}
          </button>
        ) : null}
      </fieldset>
    </details>
  );
}

const SAVED_KEY = "stayverz.admin.savedFilters";
type SavedFilter = { name: string; search: string };

function readSaved(): Record<string, SavedFilter[]> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "{}");
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, SavedFilter[]>) : {};
  } catch {
    return {};
  }
}

/**
 * Named filter sets for this list, kept in this browser (localStorage). They
 * hold only the URL query, never data. A backend endpoint can sync them later.
 */
/** Width of the saved-filters panel (Tailwind `w-72`). */
const PANEL_WIDTH = 288;

function SavedFilters({ pathname, current, onApply }: { pathname: string; current: string; onApply: (search: string) => void }) {
  const t = useT();
  const [saved, setSaved] = useState<SavedFilter[] | null>(null);
  const [name, setName] = useState("");
  // Open towards whichever side has room, so the panel never runs off a narrow screen.
  const [alignEnd, setAlignEnd] = useState(true);
  const write = (next: SavedFilter[]) => {
    const all = readSaved();
    all[pathname] = next;
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(all));
    setSaved(next);
  };
  const list = saved ?? [];
  const search = new URLSearchParams(current);
  search.delete("page");
  const currentSearch = search.toString();
  return (
    <details
      className="relative"
      onToggle={(event) => {
        if (!event.currentTarget.open) return;
        setSaved(readSaved()[pathname] ?? []);
        setAlignEnd(event.currentTarget.getBoundingClientRect().right > PANEL_WIDTH + 16);
      }}
    >
      <summary className="flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-small shadow-card hover:border-border-strong font-medium text-ink [&::-webkit-details-marker]:hidden">
        <Bookmark className="size-4" aria-hidden="true" />
        {t("admin.filters.saved")}
      </summary>
      <div className={cn("absolute z-30 mt-1 grid w-72 max-w-[calc(100vw-2rem)] gap-2 rounded-tile border border-border/80 bg-surface p-3 shadow-popover", alignEnd ? "right-0" : "left-0")}>
        {list.length === 0 ? <p className="text-caption text-ink-subtle">{t("admin.filters.noneSaved")}</p> : null}
        <ul className="grid gap-1">
          {list.map((item) => (
            <li key={item.name} className="flex items-center gap-1">
              <button type="button" onClick={() => onApply(item.search)} className="min-w-0 flex-1 truncate rounded-sm px-2 py-1.5 text-left text-small text-ink hover:bg-surface-subtle">
                {item.name}
              </button>
              <button type="button" aria-label={t("admin.filters.deleteSaved", { name: item.name })} onClick={() => write(list.filter((other) => other.name !== item.name))} className="flex size-8 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-subtle hover:text-danger">
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2 border-t border-border pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            const label = name.trim().slice(0, 40);
            if (!label || !currentSearch) return;
            write([...list.filter((item) => item.name !== label), { name: label, search: currentSearch }].slice(-12));
            setName("");
          }}
        >
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("admin.filters.saveName")} aria-label={t("admin.filters.saveName")} className="h-9 min-w-0 flex-1 rounded-sm border border-border px-2 text-small" maxLength={40} />
          <button type="submit" disabled={!currentSearch || !name.trim()} className="h-9 rounded-sm bg-ink px-3 text-small font-semibold text-white disabled:opacity-40">
            {t("admin.actions.save")}
          </button>
        </form>
        {!currentSearch ? <p className="text-caption text-ink-subtle">{t("admin.filters.saveHint")}</p> : null}
      </div>
    </details>
  );
}
