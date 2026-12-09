"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

/** Opens the browser's print dialog (save as PDF). */
export function PrintButton() {
  const t = useT();
  return (
    <Button variant="secondary" size="sm" className="print:hidden" leadingIcon={<Printer className="size-4" aria-hidden="true" />} onClick={() => window.print()}>
      {t("admin.ops.printPdf")}
    </Button>
  );
}
