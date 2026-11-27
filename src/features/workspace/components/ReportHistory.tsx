"use client";

import { CalendarDays, History, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { isOutOfRange } from "@/lib/domain/status";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import { confirmAction } from "@/stores/confirmStore";
import { selectVisibleReports, useReportStore, type ReportMode } from "@/stores/reportStore";

export function ReportHistory() {
  const mode = useReportStore((s) => s.mode);
  const reports = useReportStore(selectVisibleReports);
  const myCount = useReportStore((s) => s.myReports.length);
  const hydrated = useReportStore((s) => s.hydrated);
  const storageError = useReportStore((s) => s.storageError);
  const activeId = useReportStore((s) => s.activeId);
  const { setMode, selectReport, deleteReport, clearMyReports } = useReportStore.getState();

  const remove = async (id: string, date: string) => {
    const report = useReportStore.getState().myReports.find((r) => r.id === id);
    await deleteReport(id);
    toast.success(`Deleted the report from ${formatDate(date)}`, {
      duration: 8000,
      action: report
        ? {
            label: "Undo",
            onClick: () => {
              void useReportStore
                .getState()
                .restoreReport(report)
                .then(() => toast.success("Report restored"));
            },
          }
        : undefined,
    });
  };

  const removeAll = async () => {
    const confirmed = await confirmAction({
      title: "Delete all saved reports?",
      description: `All ${reports.length} reports saved in this browser will be deleted. Export a backup in Settings first if you want to keep them. This can't be undone.`,
      confirmLabel: "Delete all reports",
    });
    if (!confirmed) return;
    await clearMyReports();
    toast.success("All saved reports deleted");
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<History className="size-5" />}
        title="Reports"
        description="Stored only in this browser (IndexedDB), keyed by date."
      />
      <div className="mt-4">
        <SegmentedControl<ReportMode>
          label="Report source"
          value={mode}
          onChange={setMode}
          options={[
            { value: "demo", label: "Demo" },
            { value: "mine", label: `My reports (${myCount})` },
          ]}
        />
      </div>

      <div className="mt-4">
        {mode === "mine" && !hydrated ? (
          <SkeletonRows rows={3} label="Loading saved reports" />
        ) : mode === "mine" && storageError ? (
          <p className="text-sm text-severe">Local storage is unavailable: {storageError}</p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No saved reports yet. Upload one above. It will appear here, ready for trend
            comparisons.
          </p>
        ) : (
          <ul className="space-y-2">
            {reports.map((report) => {
              const flagged = report.markers.filter((m) => isOutOfRange(m.status)).length;
              const active = report.id === activeId;
              return (
                <li key={report.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => selectReport(report.id)}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      active
                        ? "border-accent bg-accent-soft"
                        : "border-border bg-surface hover:border-border-strong",
                    )}
                  >
                    <CalendarDays
                      aria-hidden
                      className={cn("size-4 shrink-0", active ? "text-accent" : "text-fg-subtle")}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">
                        {formatDate(report.date)}
                      </span>
                      <span className="block truncate text-xs text-fg-muted">
                        {report.markers.length} markers · {flagged} flagged
                        {report.fileName ? ` · ${report.fileName}` : ""}
                      </span>
                    </span>
                  </button>
                  {mode === "mine" ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete report from ${formatDate(report.date)}`}
                      onClick={() => void remove(report.id, report.date)}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {mode === "mine" && reports.length > 1 ? (
          <Button className="mt-3" variant="ghost" size="sm" onClick={() => void removeAll()}>
            Delete all saved reports
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
