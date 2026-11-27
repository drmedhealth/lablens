"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FileDown, FileSearch, LineChart, ListChecks, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Reveal } from "@/components/ui/Reveal";
import { Tabs, panelId, tabId, type TabItem } from "@/components/ui/Tabs";
import { UploadPanel } from "@/features/analysis/components/UploadPanel";
import { ExportPanel } from "@/features/export/components/ExportPanel";
import { InsightsPanel } from "@/features/insights/components/InsightsPanel";
import { CriticalCallout } from "@/features/report/components/CriticalCallout";
import { DateEstimateWarning, ReportDateHeading } from "@/features/report/components/ReportDate";
import { ResultsTable } from "@/features/report/components/ResultsTable";
import { SummaryStats } from "@/features/report/components/SummaryStats";
import { TrendsPanel } from "@/features/trends/components/TrendsPanel";
import type { LabReport } from "@/lib/domain/schemas";
import { isOutOfRange } from "@/lib/domain/status";
import { selectActiveReport, selectVisibleReports, useReportStore } from "@/stores/reportStore";
import { useUiStore, type WorkspaceTab } from "@/stores/uiStore";

import { ReportHistory } from "./ReportHistory";

const PREFIX = "workspace";

function Panel({
  tab,
  report,
  reports,
}: {
  tab: WorkspaceTab;
  report: LabReport;
  reports: LabReport[];
}) {
  switch (tab) {
    case "results":
      return <ResultsTable report={report} />;
    case "insights":
      return <InsightsPanel report={report} />;
    case "trends":
      return <TrendsPanel reports={reports} />;
    case "export":
      return <ExportPanel report={report} />;
  }
}

export function Workspace() {
  const report = useReportStore(selectActiveReport);
  const reports = useReportStore(selectVisibleReports);
  const mode = useReportStore((s) => s.mode);
  const activeTab = useUiStore((s) => s.activeTab);
  const setActiveTab = useUiStore((s) => s.setActiveTab);
  const requestUpload = useUiStore((s) => s.requestUpload);

  const flagged = report?.markers.filter((m) => isOutOfRange(m.status)).length ?? 0;
  const tabs: TabItem<WorkspaceTab>[] = [
    {
      id: "results",
      label: "Results",
      icon: <ListChecks aria-hidden className="size-4" />,
      badge: flagged ? (
        <span className="rounded-full bg-high-soft px-1.5 text-[11px] font-semibold text-high tabular-nums">
          {flagged}
        </span>
      ) : undefined,
    },
    { id: "insights", label: "Explanations", icon: <Sparkles aria-hidden className="size-4" /> },
    { id: "trends", label: "Trends", icon: <LineChart aria-hidden className="size-4" /> },
    { id: "export", label: "Doctor & export", icon: <FileDown aria-hidden className="size-4" /> },
  ];

  return (
    <section
      id="workspace"
      aria-labelledby="workspace-title"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6"
    >
      <Reveal className="mb-6">
        <h2
          id="workspace-title"
          className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl"
        >
          Your workspace
        </h2>
        <p className="mt-1 text-fg-muted">
          {mode === "demo"
            ? "You're viewing bundled sample data. Upload your own report to replace it."
            : "Your reports, analysed and saved on this device."}
        </p>
      </Reveal>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* The report comes first in the DOM so phones show results before the upload form;
            on large screens it sits in the right-hand column. */}
        <div
          id="report-panel"
          className="glass min-w-0 scroll-mt-20 space-y-5 rounded-3xl p-4 sm:p-6 lg:order-2"
        >
          {report ? (
            <>
              <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                    {report.source === "demo" ? "Sample report" : "Your report"}
                  </p>
                  <ReportDateHeading report={report} />
                </div>
                {report.labName ? <p className="text-sm text-fg-muted">{report.labName}</p> : null}
              </header>
              <DateEstimateWarning report={report} />
              <CriticalCallout report={report} />
              <SummaryStats report={report} />
              <Disclaimer compact />
              {report.source === "upload" ? (
                <p role="note" className="text-xs text-fg-muted">
                  These values were read from your file by AI and can contain mistakes. Check every
                  result, unit and range against your original report, and use the pencil button to
                  correct anything that was misread.
                </p>
              ) : null}
              <Tabs
                items={tabs}
                value={activeTab}
                onChange={setActiveTab}
                label="Report views"
                idPrefix={PREFIX}
              />
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${activeTab}-${report.id}`}
                  id={panelId(PREFIX, activeTab)}
                  role="tabpanel"
                  aria-labelledby={tabId(PREFIX, activeTab)}
                  tabIndex={0}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-xl"
                >
                  <ErrorBoundary
                    fallback={({ error, reset }) => (
                      <ErrorPanel
                        title="This view hit a problem"
                        message={error.message}
                        actions={
                          <Button size="sm" onClick={reset}>
                            Retry
                          </Button>
                        }
                      />
                    )}
                  >
                    <Panel tab={activeTab} report={report} reports={reports} />
                  </ErrorBoundary>
                </motion.div>
              </AnimatePresence>
            </>
          ) : (
            <EmptyState
              icon={<FileSearch className="size-5" />}
              title="No report selected"
              description="Upload a lab report, or switch to the demo to see how LabLens works."
              action={<Button onClick={requestUpload}>Upload a report</Button>}
            />
          )}
        </div>

        <div className="space-y-6 lg:order-1">
          <UploadPanel />
          <ReportHistory />
        </div>
      </div>
    </section>
  );
}
