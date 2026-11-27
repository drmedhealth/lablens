"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, FileUp, KeyRound, Loader2, ShieldAlert, ShieldCheck, X } from "lucide-react";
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

import { ACCEPT_ATTRIBUTE, validateFile } from "../lib/files";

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
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const analysis = useReportStore((s) => s.analysis);
  const analyzeFile = useReportStore((s) => s.analyzeFile);
  const cancel = useReportStore((s) => s.cancelAnalysis);
  const resetAnalysis = useReportStore((s) => s.resetAnalysis);
  const ready = useSettingsStore(selectIsProviderReady);
  const keysLoaded = useSettingsStore((s) => s.keysLoaded);
  const redactPII = useSettingsStore((s) => s.redactPII);
  const setRedactPII = useSettingsStore((s) => s.setRedactPII);
  const providerLabel = useSettingsStore((s) => PROVIDER_META[s.activeProvider].label);
  const openSettings = useUiStore((s) => s.openSettings);
  const uploadRequest = useUiStore((s) => s.uploadRequest);
  const setActiveTab = useUiStore((s) => s.setActiveTab);

  const busy =
    analysis.phase === "preparing" ||
    analysis.phase === "extracting" ||
    analysis.phase === "saving";

  useEffect(() => {
    if (uploadRequest > 0) inputRef.current?.click();
  }, [uploadRequest]);

  const start = async (file: File) => {
    const validation = validateFile(file);
    if (!validation.ok) {
      toast.error(validation.error);
      return;
    }
    if (!ready) {
      toast.message("Add an API key first", {
        description: "Open Settings to connect a provider.",
      });
      openSettings();
      return;
    }
    setLastFile(file);
    const report = await analyzeFile(file);
    if (report) {
      setActiveTab("results");
      toast.success("Report analysed", {
        description: `${report.markers.length} markers extracted and saved to this browser.`,
      });
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy) void start(file);
  };

  const needsKeyAction = analysis.error?.kind === "auth" || analysis.error?.kind === "missing_key";

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<FileUp className="size-5" />}
        title="Analyse a report"
        description={`PDF, PNG, JPEG or WebP up to 20 MB · Provider: ${providerLabel}`}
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
              <p className="mt-1 text-xs text-fg-muted">or</p>
              <Button className="mt-3" onClick={() => inputRef.current?.click()}>
                Choose a file
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT_ATTRIBUTE}
                className="sr-only"
                aria-label="Upload lab report"
                tabIndex={-1}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void start(file);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {analysis.phase === "error" && analysis.error ? (
          <ErrorPanel
            title="We couldn't analyse that report"
            message={analysis.error.message}
            hint={analysis.error.hint}
            actions={
              <>
                {lastFile && !needsKeyAction ? (
                  <Button size="sm" onClick={() => void start(lastFile)}>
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
