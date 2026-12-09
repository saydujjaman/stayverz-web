export function EditorSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-border/80 bg-surface shadow-card" aria-busy="true">
      <div className="h-11 border-b border-border bg-surface-subtle" />
      <div className="grid gap-3 px-8 py-6">
        <div className="h-7 w-2/3 animate-pulse rounded bg-surface-subtle" />
        <div className="h-4 w-full animate-pulse rounded bg-surface-subtle" />
        <div className="h-4 w-11/12 animate-pulse rounded bg-surface-subtle" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-surface-subtle" />
        <div className="h-40 w-full animate-pulse rounded-tile bg-surface-subtle" />
      </div>
    </div>
  );
}
