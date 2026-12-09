import { isMockData } from "@/lib/api/admin";
import type { FinanceReport } from "@/types/admin";
import { ExportMenu } from "./export-menu";

/** Export of a finance list with the filters currently in the URL (CSV directly; PDF and Excel from the backend). */
export function ExportButton({ report }: { report: FinanceReport }) {
  return <ExportMenu resource={`finance_${report}`} backendExports={!isMockData()} filenameBase={report} />;
}
