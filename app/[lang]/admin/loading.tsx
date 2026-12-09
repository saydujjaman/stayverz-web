import { Skeleton } from "@/components/ui/skeleton";

const BARS = [46, 62, 38, 70, 55, 82, 64, 90, 58, 74, 68, 86];

/** Mirrors the console layout (header, figure strip, chart and list) so content lands without a jump. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-7 w-64 max-w-full" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-7 grid grid-cols-2 overflow-hidden rounded-card border border-border/80 bg-surface shadow-card desktop:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 border-border/70 px-5 py-5 max-desktop:[&:nth-child(-n+2)]:border-b max-desktop:odd:border-r desktop:[&:not(:first-child)]:border-l">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-32 max-w-full" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-64 max-w-full" />
          <div className="mt-6 flex h-[200px] items-end gap-2 sm:gap-3">
            {BARS.map((height, index) => (
              <span key={index} aria-hidden="true" className="skeleton block flex-1 rounded-t-[5px]" style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
        <div className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <Skeleton className="h-4 w-32" />
          <div className="mt-5 flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton shape="block" className="size-9 shrink-0 rounded-sm" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3 w-3/5" />
                  <Skeleton className="h-2.5 w-2/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
