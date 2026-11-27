"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, FileUp, KeyRound, Loader2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Switch } from "@/components/ui/Switch";
import { PROVIDER_META } from "@/lib/ai/registry";
import { cn } from "@/lib/utils/cn";
import { useReportStore, type AnalysisPhase } from "@/stores/reportStore";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { formatDate } from "@/lib/utils/format";

import { ACCEPT_ATTRIBUTE } from "../lib/files";
import { MAX_PHOTOS, validateSelection } from "../lib/prepare";

const STEPS: { phase: Exclude<AnalysisPhase, "idle" | "done" | "error">; label: string }[] = [
  { phase: "preparing", label: "Reading file on your device" },
  { phase: "extracting", label: "Extracting markers with AI" },
  { phase: "saving", label: "Saving to this browser" },
];

function stepState(step: number, phase: AnalysisPhase): "done" | "active" | "pending" {
  const current = STEPS.findIndex((s) => s.phase === phase);
  if (phase === "done" || current > step) return "done";
  return current === step ? "active" : "pending";
}

function Progress({
  phase,
  fileName,
  onCancel,
}: {
  phase: AnalysisPhase;
  fileName: string | null;
  onCancel: () => void;
}) {
  const active = STEPS.find((s) => s.phase === phase);
  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="text-sm font-medium text-fg">
        {active ? `${active.label}…` : "Working…"} <span className="text-fg-muted">{fileName}</span>
      </p>
      <ol className="space-y-2">
        {STEPS.map((step, i) => {
          const state = stepState(i, phase);
          return (
            <li key={step.phase} className="flex items-center gap-3 text-sm">
              <span
                aria-hidden
                className={cn(
                  "grid size-6 place-items-center rounded-full border",
                  state === "done" && "border-normal bg-normal-soft text-normal",
                  state === "active" && "border-accent text-accent",
                  state === "pending" && "border-border text-fg-subtle",
                )}
              >
                {state === "done" ? (
                  <Check className="size-3.5" />
                ) : state === "active" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <span className="size-1.5 rounded-full bg-current" />
                )}
              </span>
              <span className={state === "pending" ? "text-fg-subtle" : "text-fg"}>
                {step.label}
              </span>
              <span className="sr-only">({state})</span>
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        size="sm"
        leftIcon={<X aria-hidden className="size-4" />}
        onClick={onCancel}
      >
        Cancel
      </Button>
    </div>
  );
}

export function UploadPanel() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);

  const analysis = useReportStore((s) => s.analysis);
  const analyzeFile = useReportStore((s) => s.analyzeFile);
  const cancel = useReportStore((s) => s.cancelAnalysis);
  const resetAnalysis = useReportStore((s) => s.resetAnalysis);
  const saveDuplicateAnyway = useReportStore((s) => s.saveDuplicateAnyway);
  const openExistingDuplicate = useReportStore((s) => s.openExistingDuplicate);
  const ready = useSettingsStore(selectIsProviderReady);
  const keysLoaded = useSettingsStore((s) => s.keysLoaded);
  const redactPII = useSettingsStore((s) => s.redactPII);
  const setRedactPII = useSettingsStore((s) => s.setRedactPII);
  const providerLabel = useSettingsStore((s) => PROVIDER_META[s.activeProvider].label);
  const openSettings = useUiStore((s) => s.openSettings);
  const uploadRequest = useUiStore((s) => s.uploadRequest);
  const setActiveTab = useUiStore((s) => s.setActiveTab);
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const pendingUpload = useUiStore((s) => s.pendingUpload);
  const setPendingUpload = useUiStore((s) => s.setPendingUpload);
  const lastFiles = useUiStore((s) => s.lastUpload);
  const setLastFiles = useUiStore((s) => s.setLastUpload);

  const busy =
    analysis.phase === "preparing" ||
    analysis.phase === "extracting" ||
    analysis.phase === "saving";

  useEffect(() => {
    if (uploadRequest > 0) inputRef.current?.click();
  }, [uploadRequest]);

  const announce = (report: Awaited<ReturnType<typeof analyzeFile>>) => {
    if (!report) return;
    setActiveTab("results");
    toast.success("Report analysed", {
      description: `${report.markers.length} markers extracted and saved to this browser.`,
    });
  };

  const start = async (files: readonly File[], allowDuplicate = false) => {
    const error = validateSelection(files);
    if (error) {
      toast.error(error);
      return;
    }
    if (!ready) {
      // Keep the choice: it is analysed as soon as a key is saved.
      setPendingUpload(files);
      toast.message("Add an API key first", {
        description: "Your file is kept on this device and analysed once a key is saved.",
      });
      openSettings();
      return;
    }
    setPendingUpload(null);
    setLastFiles(files);
    announce(await analyzeFile(files, { allowDuplicate }));
  };

  // Resume a file chosen before a key existed, once a key is saved and Settings closes.
  useEffect(() => {
    if (!ready || settingsOpen || busy || !pendingUpload) return;
    void start(pendingUpload);
    // start is recreated each render; this effect only reacts to the key and pending file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settingsOpen, busy, pendingUpload]);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0 && !busy) void start(files);
  };

  const duplicate = analysis.phase === "duplicate" ? analysis.duplicate : null;

  const needsKeyAction = analysis.error?.kind === "auth" || analysis.error?.kind === "missing_key";

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<FileUp className="size-5" />}
        title="Analyse a report"
        description={`A PDF, or up to ${MAX_PHOTOS} photos (PNG, JPEG, WebP) of one report · 20 MB each · Provider: ${providerLabel}`}
      />

      <div className="mt-5 space-y-4">
        {keysLoaded && !ready ? (
          <div className="rounded-2xl border border-violet/30 bg-violet-soft p-4">
            <p className="text-sm font-semibold text-fg">
              Connect an AI provider to analyse your own reports
            </p>
            <p className="mt-1 text-sm text-fg-muted">
              Your key is encrypted and stored only in this browser. Until then, explore the sample
              report below.
            </p>
            <Button
              className="mt-3"
              size="sm"
              variant="violet"
              leftIcon={<KeyRound aria-hidden className="size-4" />}
              onClick={openSettings}
            >
              Add an API key
            </Button>
          </div>
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {busy ? (
            <motion.div
              key="progress"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Progress phase={analysis.phase} fileName={analysis.fileName} onCancel={cancel} />
            </motion.div>
          ) : (
            <motion.div
              key="dropzone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
                dragging
                  ? "border-accent bg-accent-soft"
                  : "border-border hover:border-border-strong",
              )}
            >
              <FileUp aria-hidden className="mx-auto size-8 text-accent" />
              <p className="mt-3 text-sm font-medium text-fg">Drag and drop your lab report here</p>
              <p className="mt-1 text-xs text-fg-muted">
                Several pages? Select all the photos at once; they&apos;re read as one report.
              </p>
              <p className="mt-1 text-xs text-fg-muted">or</p>
              <Button className="mt-3" onClick={() => inputRef.current?.click()}>
                Choose file or photos
              </Button>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPT_ATTRIBUTE}
                className="sr-only"
                aria-label="Upload lab report"
                tabIndex={-1}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length > 0) void start(files);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {pendingUpload && !busy ? (
          <div
            role="status"
            className="rounded-2xl border border-border bg-surface-muted p-4 text-sm"
          >
            <p className="text-fg">
              <strong className="font-semibold">{pendingUpload[0]?.name}</strong>
              {pendingUpload.length > 1 ? ` and ${pendingUpload.length - 1} more` : ""} will be
              analysed as soon as you save an API key.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="violet" onClick={openSettings}>
                Add an API key
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPendingUpload(null)}>
                Discard file
              </Button>
            </div>
          </div>
        ) : null}

        {duplicate ? (
          <div role="alert" className="rounded-2xl border border-high/40 bg-high-soft p-4 text-sm">
            <p className="flex items-start gap-2 text-fg">
              <Copy aria-hidden className="mt-0.5 size-4 shrink-0 text-high" />
              {duplicate.reason === "file" ? (
                <span>
                  You already analysed this file: it&apos;s saved as the report from{" "}
                  <strong>{formatDate(duplicate.existingDate)}</strong>. Nothing was sent to your
                  provider.
                </span>
              ) : (
                <span>
                  This looks like a duplicate of your report from{" "}
                  <strong>{formatDate(duplicate.existingDate)}</strong> (same date and results).
                </span>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={openExistingDuplicate}>
                {duplicate.reason === "file" ? "Open the saved report" : "Skip, keep the saved one"}
              </Button>
              {duplicate.reason === "file" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => lastFiles && void start(lastFiles, true)}
                >
                  Analyse anyway
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void saveDuplicateAnyway().then(announce)}
                >
                  Save as a new report
                </Button>
              )}
            </div>
          </div>
        ) : null}

        {analysis.phase === "error" && analysis.error ? (
          <ErrorPanel
            title="We couldn't analyse that report"
            message={analysis.error.message}
            hint={analysis.error.hint}
            actions={
              <>
                {lastFiles && !needsKeyAction ? (
                  <Button size="sm" onClick={() => void start(lastFiles)}>
                    Try again
                  </Button>
                ) : null}
                {needsKeyAction ? (
                  <Button size="sm" variant="violet" onClick={openSettings}>
                    Open settings
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={resetAnalysis}>
                  Dismiss
                </Button>
              </>
            }
          />
        ) : null}

        {analysis.phase !== "idle" &&
        (analysis.notices.length > 0 || analysis.redactedCount > 0) ? (
          <div
            className={cn(
              "space-y-1 rounded-2xl border p-3 text-sm",
              analysis.notices.length > 0
                ? "border-high/40 bg-high-soft"
                : "border-border bg-surface-muted",
            )}
            role="status"
          >
            {analysis.redactedCount > 0 ? (
              <p className="flex items-center gap-2 text-fg">
                <ShieldCheck aria-hidden className="size-4 text-normal" />
                Removed {analysis.redactedCount} personal identifier
                {analysis.redactedCount === 1 ? "" : "s"} before sending. Redaction is best-effort.
              </p>
            ) : null}
            {analysis.notices.map((notice) => (
              <p key={notice} className="flex items-start gap-2 text-fg">
                <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-high" />
                {notice}
              </p>
            ))}
          </div>
        ) : null}

        <Switch
          checked={redactPII}
          onChange={setRedactPII}
          label="Try to remove identifiers (best-effort)"
          description="For text-based PDFs, LabLens looks for labelled fields such as name, date of birth and IDs (in English and several other languages) and removes them on your device before sending. It can miss identifiers it doesn't recognise. Photos and scanned PDFs can't be redacted and are sent to your provider as-is."
        />
      </div>
    </Card>
  );
}
