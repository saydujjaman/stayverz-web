import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface StatCardProps {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  noteTone?: "teal" | "subtle";
}

export function StatCard({ label, value, note, noteTone = "teal" }: StatCardProps) {
  return (
    <div className="rounded-tile border border-border bg-surface px-4 py-[17px]">
      <p className="text-[14px] leading-5 text-ink-subtle">{label}</p>
      <p className="mt-1 text-[22px] font-bold leading-7 tracking-[-0.01em] text-ink desktop:text-[24px] desktop:leading-8">{value}</p>
      {note ? <p className={cn("mt-1 text-small", noteTone === "teal" ? "text-teal" : "text-ink-subtle")}>{note}</p> : null}
    </div>
  );
}

export function StatGrid({ children, columns = 4 }: { children: ReactNode; columns?: 3 | 4 }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 desktop:gap-4", columns === 4 ? "wide:grid-cols-4 desktop:grid-cols-3" : "desktop:grid-cols-3")}>{children}</div>
  );
}
