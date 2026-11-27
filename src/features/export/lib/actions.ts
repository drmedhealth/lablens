import { toast } from "sonner";

import type { LabReport } from "@/lib/domain/schemas";
import { buildMarkdownSummary } from "@/lib/domain/summary";
import { downloadText } from "@/lib/utils/format";

export function exportMarkdown(report: LabReport): void {
  downloadText(`lablens-summary-${report.date}.md`, buildMarkdownSummary(report, report.insights));
  toast.success("Markdown summary downloaded");
}

/** Opens the browser print dialog; the print stylesheet renders only the summary. */
export function printSummary(): void {
  window.print();
}
