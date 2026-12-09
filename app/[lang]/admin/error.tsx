"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

/**
 * Shown when an admin page cannot load its data (API mode with the backend
 * down, a timeout, or an unexpected response). Never falls back to sample data.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center rounded-card border border-border/80 bg-surface px-6 py-12 text-center shadow-card">
      <span className="flex size-12 items-center justify-center rounded-tile bg-danger-tint text-danger" aria-hidden="true">
        <AlertTriangle className="size-5" strokeWidth={1.75} />
      </span>
      <h1 className="mt-4 text-[17px] font-semibold text-ink">{t("admin.loadError.title")}</h1>
      <p className="mt-2 text-small text-ink-subtle">{t("admin.loadError.body")}</p>
      {error.digest ? <p className="mt-2 text-[12px] text-ink-subtle">{t("admin.loadError.reference", { id: error.digest })}</p> : null}
      <Button className="mt-6" variant="secondary" size="sm" leadingIcon={<RotateCw className="size-4" aria-hidden="true" />} onClick={reset}>
        {t("admin.loadError.retry")}
      </Button>
    </div>
  );
}
