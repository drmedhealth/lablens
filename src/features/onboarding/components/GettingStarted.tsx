"use client";

import { Check, FileUp, FlaskConical, KeyRound, X } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";
import { useReportStore } from "@/stores/reportStore";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

/** True once persisted settings have loaded, so dismissed guides never flash. */
function useSettingsHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useSettingsStore.persist.onFinishHydration(onChange),
    () => useSettingsStore.persist.hasHydrated(),
    () => false,
  );
}

export interface GuideProgress {
  demo: boolean;
  key: boolean;
  upload: boolean;
}

/** Which of the three steps are done. */
export function guideProgress(input: {
  demoExplored: boolean;
  providerReady: boolean;
  savedReports: number;
}): GuideProgress {
  return {
    demo: input.demoExplored || input.savedReports > 0,
    key: input.providerReady,
    upload: input.savedReports > 0,
  };
}

function Step({
  index,
  done,
  icon,
  title,
  body,
  action,
}: {
  index: number;
  done: boolean;
  icon: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <li className="flex flex-1 flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold",
            done ? "border-normal bg-normal-soft text-normal" : "border-accent text-accent",
          )}
        >
          {done ? <Check className="size-4" /> : index}
        </span>
        <p className="flex items-center gap-2 font-semibold text-fg">
          {icon}
          {title}
          <span className="sr-only">{done ? "(done)" : "(to do)"}</span>
        </p>
      </div>
      <p className="text-sm text-fg-muted">{body}</p>
      <div className="mt-auto">{action}</div>
    </li>
  );
}

/** Three-step, dismissible "How it works" guide: demo, add a key, upload. */
export function GettingStarted() {
  const hydrated = useSettingsHydrated();
  const dismissed = useSettingsStore((s) => s.guideDismissed);
  const setDismissed = useSettingsStore((s) => s.setGuideDismissed);
  const ready = useSettingsStore(selectIsProviderReady);
  const demoExplored = useUiStore((s) => s.demoExplored);
  const markDemoExplored = useUiStore((s) => s.markDemoExplored);
  const savedReports = useReportStore((s) => s.myReports.length);
  const setMode = useReportStore((s) => s.setMode);
  const openSettings = useUiStore((s) => s.openSettings);
  const requestUpload = useUiStore((s) => s.requestUpload);
  const setActiveTab = useUiStore((s) => s.setActiveTab);

  if (!hydrated || dismissed) return null;
  const progress = guideProgress({ demoExplored, providerReady: ready, savedReports });

  return (
    <section
      aria-labelledby="guide-title"
      className="mx-auto mb-10 max-w-7xl px-4 sm:px-6"
      data-testid="getting-started"
    >
      <div className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="guide-title" className="text-lg font-semibold text-fg">
              How it works: three steps
            </h2>
            <p className="text-sm text-fg-muted">
              Everything runs in your browser. You can come back to this guide from the command
              palette.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dismiss the getting-started guide"
            onClick={() => setDismissed(true)}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <ol className="mt-4 flex flex-col gap-3 md:flex-row">
          <Step
            index={1}
            done={progress.demo}
            icon={<FlaskConical aria-hidden className="size-4 text-accent" />}
            title="Try the demo"
            body="See sample results, explanations and trends without uploading anything."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  markDemoExplored();
                  setMode("demo");
                  setActiveTab("results");
                  document.getElementById("workspace")?.scrollIntoView({ block: "start" });
                }}
              >
                Open the demo
              </Button>
            }
          />
          <Step
            index={2}
            done={progress.key}
            icon={<KeyRound aria-hidden className="size-4 text-accent" />}
            title="Add your AI key"
            body="Paste a key from Anthropic, OpenAI, Gemini or OpenRouter, or use Ollama locally. It's encrypted in this browser."
            action={
              <Button size="sm" variant="secondary" onClick={openSettings}>
                {progress.key ? "Change provider" : "Add a key"}
              </Button>
            }
          />
          <Step
            index={3}
            done={progress.upload}
            icon={<FileUp aria-hidden className="size-4 text-accent" />}
            title="Upload your report"
            body="A PDF or photos of your lab report. Check the extracted values against the original."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  document.getElementById("workspace")?.scrollIntoView({ block: "start" });
                  requestUpload();
                }}
              >
                Upload a report
              </Button>
            }
          />
        </ol>
        {progress.demo && progress.key && progress.upload ? (
          <Button className="mt-4" size="sm" onClick={() => setDismissed(true)}>
            All done, hide this guide
          </Button>
        ) : null}
      </div>
    </section>
  );
}
