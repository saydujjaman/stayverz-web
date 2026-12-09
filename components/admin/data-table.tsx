import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { listHref } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils/cn";
import type { Page } from "@/types/admin";
import { EmptyState } from "./ui";

type Params = Record<string, string | string[] | undefined>;

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Field name sent as `sort`; omit for unsortable columns. */
  sort?: string;
  align?: "left" | "right";
  /** Hidden in the mobile card view (shown in the table only). */
  desktopOnly?: boolean;
  /** An interactive cell (e.g. a bulk-select checkbox): never the row link, and kept outside the link on mobile cards. */
  control?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  page: Page<T>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** The row's primary link: the first column links to it, and mobile cards open it. */
  rowHref?: (row: T) => string;
  pathname: string;
  params: Params;
  emptyTitle?: string;
  emptyDescription?: string;
}

/**
 * Server-rendered data table: sorting and pagination are links, so lists work
 * without JavaScript and stay shareable. Below 900 px rows become cards.
 */
export async function DataTable<T>({ page, columns, rowKey, rowHref, pathname, params, emptyTitle, emptyDescription }: DataTableProps<T>) {
  const { t } = await getI18n();
  const currentSort = typeof params.sort === "string" ? params.sort : undefined;
  const currentDir = params.dir === "asc" ? "asc" : "desc";
  if (page.items.length === 0) {
    return (
      <div className="rounded-card border border-border/80 bg-surface shadow-card">
        <EmptyState title={emptyTitle ?? t("admin.table.emptyTitle")} description={emptyDescription ?? t("admin.table.emptyBody")} />
      </div>
    );
  }
  const linkIndex = columns.findIndex((column) => !column.control);
  return (
    <div className="overflow-hidden rounded-card border border-border/80 bg-surface shadow-card">
      <div className="hidden overflow-x-auto desktop:block">
        <table className="w-full min-w-[720px] border-collapse text-left text-[13.5px] leading-5">
          <thead>
            <tr className="border-b border-border/80 bg-surface-subtle/60">
              {columns.map((column) => {
                const active = column.sort && currentSort === column.sort;
                const nextDir = active && currentDir === "desc" ? "asc" : "desc";
                return (
                  <th key={column.key} scope="col" className={cn("h-10 whitespace-nowrap px-4 text-[11px] font-semibold uppercase tracking-[0.07em] text-ink-subtle first:pl-5 last:pr-5", column.align === "right" && "text-right")} aria-sort={active ? (currentDir === "asc" ? "ascending" : "descending") : undefined}>
                    {column.sort ? (
                      <Link href={listHref(pathname, params, { sort: column.sort, dir: nextDir, page: null })} className={cn("group inline-flex items-center gap-1 hover:text-ink", active && "text-ink")}>
                        {column.header}
                        {active ? currentDir === "asc" ? <ArrowUp className="size-3.5" aria-hidden="true" /> : <ArrowDown className="size-3.5" aria-hidden="true" /> : <ArrowUpDown className="size-3.5 opacity-40 group-hover:opacity-80" aria-hidden="true" />}
                      </Link>
                    ) : column.control ? (
                      <span className="sr-only">{column.header}</span>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {page.items.map((row) => (
              <tr key={rowKey(row)} className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-surface-subtle/50">
                {columns.map((column, index) => (
                  <td key={column.key} className={cn("px-4 py-3 align-middle text-ink-secondary first:pl-5 last:pr-5", column.align === "right" && "text-right tabular-nums", column.className)}>
                    {index === linkIndex && rowHref ? (
                      <Link href={rowHref(row)} className="font-medium text-ink underline-offset-4 transition-colors hover:text-primary-strong hover:underline">
                        {column.cell(row)}
                      </Link>
                    ) : (
                      column.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border/70 desktop:hidden">
        {page.items.map((row) => {
          const controls = columns.filter((column) => column.control);
          const [head, ...rest] = columns.filter((column) => !column.desktopOnly && !column.control);
          const content = (
            <>
              <div className="text-[15px] font-semibold text-ink">{head?.cell(row)}</div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
                {rest.map((column) => (
                  <div key={column.key} className="min-w-0">
                    <dt className="text-caption text-ink-subtle">{column.header}</dt>
                    <dd className="truncate text-small text-ink-secondary">{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
          return (
            <li key={rowKey(row)} className="flex items-start">
              {controls.length ? <div className="flex shrink-0 flex-col gap-2 py-4 pl-4">{controls.map((column) => <div key={column.key}>{column.cell(row)}</div>)}</div> : null}
              {rowHref ? (
                <Link href={rowHref(row)} className="block min-w-0 flex-1 px-4 py-4 active:bg-surface-subtle">
                  {content}
                </Link>
              ) : (
                <div className="min-w-0 flex-1 px-4 py-4">{content}</div>
              )}
            </li>
          );
        })}
      </ul>

      <Pagination page={page} pathname={pathname} params={params} />
    </div>
  );
}

/** Page navigation for a list; also used under card grids. */
export async function Pagination<T>({ page, pathname, params }: { page: Page<T>; pathname: string; params: Params }) {
  const { t, format } = await getI18n();
  const pages = Math.max(1, Math.ceil(page.total / page.pageSize));
  const firstShown = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const lastShown = Math.min(page.total, page.page * page.pageSize);
  return (
    <nav aria-label={t("admin.table.pagination")} className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3 desktop:px-5">
        <p className="text-[13px] tabular-nums text-ink-subtle">{t("admin.table.showing", { from: format.number(firstShown), to: format.number(lastShown), total: format.number(page.total) })}</p>
        <div className="flex items-center gap-1">
          <PageLink disabled={page.page <= 1} href={listHref(pathname, params, { page: page.page - 1 })} label={t("admin.table.previous")}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </PageLink>
          <span className="px-2 text-small text-ink-secondary sm:hidden">{t("admin.table.pageOf", { page: format.number(page.page), pages: format.number(pages) })}</span>
          <span className="hidden items-center gap-1 sm:flex">
            {pageWindow(page.page, pages).map((item, index) =>
              item === null ? (
                <span key={`gap-${index}`} className="px-1 text-small text-ink-subtle" aria-hidden="true">…</span>
              ) : item === page.page ? (
                <span key={item} aria-current="page" className="flex h-8 min-w-8 items-center justify-center rounded-sm bg-ink px-2 text-[13px] font-semibold tabular-nums text-white">{format.number(item)}</span>
              ) : (
                <Link key={item} href={listHref(pathname, params, { page: item })} aria-label={t("admin.table.pageOf", { page: format.number(item), pages: format.number(pages) })} className="flex h-8 min-w-8 items-center justify-center rounded-sm px-2 text-[13px] font-medium tabular-nums text-ink-secondary hover:bg-surface-subtle hover:text-ink">{format.number(item)}</Link>
              ),
            )}
          </span>
          <PageLink disabled={page.page >= pages} href={listHref(pathname, params, { page: page.page + 1 })} label={t("admin.table.next")}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </PageLink>
        </div>
    </nav>
  );
}

/** Page numbers around the current one, with gaps (null) for skipped runs. */
function pageWindow(current: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, current - 1, current, current + 1].filter((item) => item >= 1 && item <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((item, index) => {
    if (index > 0 && item - sorted[index - 1]! > 1) out.push(null);
    out.push(item);
  });
  return out;
}

function PageLink({ disabled, href, label, children }: { disabled: boolean; href: string; label: string; children: ReactNode }) {
  const classes = "flex size-8 items-center justify-center rounded-sm border border-border/80 bg-surface shadow-card transition-colors";
  if (disabled) return <span aria-disabled="true" aria-label={label} className={cn(classes, "text-ink-disabled")}>{children}</span>;
  return (
    <Link href={href} aria-label={label} className={cn(classes, "text-ink hover:bg-surface-subtle")}>
      {children}
    </Link>
  );
}

/** Status tabs as links (keep other filters, reset the page). */
export async function FilterTabs({ pathname, params, name, options }: { pathname: string; params: Params; name: string; options: { value: string; label: string; count?: number }[] }) {
  const current = typeof params[name] === "string" ? params[name] : "";
  const { format } = await getI18n();
  return (
    <div className="-mx-4 mb-4 overflow-x-auto px-4 desktop:mx-0 desktop:px-0">
      <ul className="flex w-max gap-0.5 rounded-control border border-border/70 bg-surface-subtle/80 p-0.5">
        {options.map((option) => {
          const active = option.value === current;
          return (
            <li key={option.value || "all"}>
              <Link
                href={listHref(pathname, params, { [name]: option.value || null, page: null })}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 text-[13px] font-medium transition-colors", active ? "bg-surface text-ink shadow-card ring-1 ring-border/80" : "text-ink-subtle hover:text-ink")}
              >
                {option.label}
                {option.count !== undefined ? <span className={cn("rounded-full px-1.5 text-[11px] font-semibold tabular-nums", active ? "bg-surface-subtle text-ink-secondary" : "text-ink-disabled")}>{format.number(option.count)}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
