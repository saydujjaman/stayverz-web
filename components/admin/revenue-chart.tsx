import { getI18n } from "@/lib/i18n/server";
import { toIsoMonth } from "@/lib/dates/iso-date";
import { formatCompactAmount } from "@/lib/format/money";
import { cn } from "@/lib/utils/cn";
import type { MonthlyRevenue } from "@/types/admin";

/** Rounds the axis top up to 1, 2, 2.5 or 5 × 10ⁿ so gridlines land on clean figures. */
function niceMax(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= value) ?? 10;
  return step * power;
}

const TICKS = 4;

/**
 * Monthly gross bookings with platform commission overlaid, and refunds beside them. Server-rendered
 * SVG-free markup: bars grow in once with CSS, and each month shows a hover card (pure CSS, no
 * client JavaScript). Screen readers get the same figures as a table.
 */
export async function RevenueChart({ data }: { data: MonthlyRevenue[] }) {
  const { t, format } = await getI18n();
  const max = niceMax(Math.max(1, ...data.map((row) => row.gross)));
  const ticks = Array.from({ length: TICKS + 1 }, (_, index) => (max / TICKS) * (TICKS - index));
  const last = data.length - 1;
  return (
    <figure>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-subtle" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[3px] bg-primary/25" />{t("admin.finance.gross")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[3px] bg-primary" />{t("admin.finance.platformRevenue")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[3px] bg-ink-disabled" />{t("admin.finance.refunds")}</span>
      </div>
      <div className="mt-5 flex gap-3" aria-hidden="true">
        <div className="flex h-[220px] shrink-0 flex-col justify-between pb-6 text-right text-[11px] tabular-nums leading-none text-ink-disabled">
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{formatCompactAmount(tick)}</span>
          ))}
        </div>
        <div className="relative h-[220px] min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {ticks.map((tick, index) => (
              <span key={tick} className={index === TICKS ? "h-px bg-border" : "h-px bg-[repeating-linear-gradient(90deg,var(--color-border)_0_4px,transparent_4px_8px)]"} />
            ))}
          </div>
          <div className="relative flex h-full items-end gap-1 sm:gap-2">
            {data.map((row, index) => {
              const label = format.month(toIsoMonth(row.month), "monthShort");
              const share = row.gross ? (row.commission / row.gross) * 100 : 0;
              // Keep the hover card inside the plot: edge months anchor it to their outer side.
              const align = index < 2 ? "left-0" : index > last - 2 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <div key={row.month} className="group/col relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <span className="pointer-events-none absolute inset-x-0 top-0 bottom-6 rounded-sm bg-ink/[0.035] opacity-0 transition-opacity duration-150 group-hover/col:opacity-100" />
                  <div className="relative flex w-full flex-1 items-end justify-center gap-[3px]">
                    <div
                      className={cn(
                        "relative w-full max-w-[30px] origin-bottom animate-grow-y overflow-hidden rounded-t-[5px] transition-colors",
                        index === last ? "bg-primary/25 group-hover/col:bg-primary/35" : "bg-primary/15 group-hover/col:bg-primary/25",
                      )}
                      style={{ height: `${(row.gross / max) * 100}%`, animationDelay: `${Math.min(index, 11) * 25}ms` }}
                    >
                      <div className="absolute inset-x-0 bottom-0 bg-primary" style={{ height: `${row.gross ? Math.max(2, share) : 0}%` }} />
                    </div>
                    {row.refunds ? <div className="w-1 origin-bottom animate-grow-y rounded-t-full bg-ink-disabled" style={{ height: `${(row.refunds / max) * 100}%`, animationDelay: `${Math.min(index, 11) * 25 + 60}ms` }} /> : null}
                  </div>
                  <span className={index === last ? "h-4 truncate text-[11px] font-semibold leading-4 text-ink" : "h-4 truncate text-[11px] leading-4 text-ink-subtle transition-colors group-hover/col:text-ink"}>{label}</span>
                  <div className={cn("chart-tip pointer-events-none absolute top-1 z-10 w-max min-w-40 rounded-tile border border-border/80 bg-surface px-3 py-2.5 text-[12px] shadow-popover", align)}>
                    <p className="font-semibold text-ink">{format.month(toIsoMonth(row.month))}</p>
                    <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 tabular-nums">
                      <dt className="flex items-center gap-1.5 text-ink-subtle"><span className="size-2 rounded-[3px] bg-primary/25" />{t("admin.finance.gross")}</dt>
                      <dd className="text-right font-medium text-ink">{format.money(row.gross)}</dd>
                      <dt className="flex items-center gap-1.5 text-ink-subtle"><span className="size-2 rounded-[3px] bg-primary" />{t("admin.finance.platformRevenue")}</dt>
                      <dd className="text-right font-medium text-ink">{format.money(row.commission)}</dd>
                      <dt className="flex items-center gap-1.5 text-ink-subtle"><span className="size-2 rounded-[3px] bg-ink-disabled" />{t("admin.finance.refunds")}</dt>
                      <dd className="text-right font-medium text-ink">{format.money(row.refunds)}</dd>
                    </dl>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <figcaption className="sr-only">{t("admin.finance.monthlyRevenue")}</figcaption>
      <table className="sr-only">
        <thead>
          <tr>
            <th>{t("admin.finance.month")}</th>
            <th>{t("admin.finance.gross")}</th>
            <th>{t("admin.finance.platformRevenue")}</th>
            <th>{t("admin.finance.refunds")}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.month}>
              <td>{format.month(toIsoMonth(row.month))}</td>
              <td>{format.money(row.gross)}</td>
              <td>{format.money(row.commission)}</td>
              <td>{format.money(row.refunds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
