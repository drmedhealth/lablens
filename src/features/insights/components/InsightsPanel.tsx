"use client";

import { BookOpen, HeartPulse, Leaf, RefreshCw, Sparkles, X } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PROVIDER_META } from "@/lib/ai/registry";
import { abnormalMarkers } from "@/lib/domain/insights";
import { LANGUAGE_PROMPT_NAMES } from "@/lib/domain/languages";
import type { LabReport } from "@/lib/domain/schemas";
import { formatMarkerValue } from "@/lib/domain/summary";
import { Reveal } from "@/components/ui/Reveal";
import { useReportStore } from "@/stores/reportStore";
import { selectIsProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

function SourceBadge({ report }: { report: LabReport }) {
  const insights = report.insights;
  if (!insights) return null;
  const text =
    insights.source === "ai"
      ? `AI · ${insights.provider ? PROVIDER_META[insights.provider].label : "provider"} · ${insights.model ?? ""} · ${LANGUAGE_PROMPT_NAMES[insights.language]}`
      : "Offline reference library · English";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-fg-muted">
      {insights.source === "ai" ? (
        <Sparkles aria-hidden className="size-3.5 text-violet" />
      ) : (
        <BookOpen aria-hidden className="size-3.5" />
      )}
      {text}
    </span>
  );
}

function List({
  title,
  icon,
  items,
}: {
  title: string;
  icon: ReactNode;
  items: readonly string[];
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-fg">
        {icon}
        {title}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function InsightsPanel({ report }: { report: LabReport }) {
  const job = useReportStore((s) => s.insightsJob);
  const generate = useReportStore((s) => s.generateAIInsights);
  const cancel = useReportStore((s) => s.cancelInsights);
  const ready = useSettingsStore(selectIsProviderReady);
  const openSettings = useUiStore((s) => s.openSettings);

  const running = job.status === "running" && job.reportId === report.id;
  const failed = job.status === "error" && job.reportId === report.id;
  const insights = report.insights;
  const abnormal = abnormalMarkers(report.markers);
  const language = useSettingsStore((s) => s.explanationLanguage);
  const offlineNotice =
    insights?.source !== "ai" && language !== "en"
      ? "These explanations come from the offline library and are in English. Generate AI explanations to get them in your chosen language."
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SourceBadge report={report} />
        <div className="flex gap-2">
          {running ? (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<X aria-hidden className="size-4" />}
              onClick={cancel}
            >
              Stop
            </Button>
          ) : (
            <Button
              size="sm"
              variant="violet"
              leftIcon={
                insights?.source === "ai" ? (
                  <RefreshCw aria-hidden className="size-4" />
                ) : (
                  <Sparkles aria-hidden className="size-4" />
                )
              }
              onClick={ready ? () => void generate() : openSettings}
            >
              {!ready
                ? "Add a key for AI explanations"
                : insights?.source === "ai"
                  ? "Regenerate"
                  : "Generate AI explanations"}
            </Button>
          )}
        </div>
      </div>

      {offlineNotice ? (
        <p role="note" className="rounded-xl bg-surface-muted px-3 py-2 text-xs text-fg-muted">
          {offlineNotice}
        </p>
      ) : null}

      {failed && job.error ? (
        <ErrorPanel
          title="Couldn't generate explanations"
          message={job.error.message}
          hint={job.error.hint}
          actions={
            <Button size="sm" onClick={() => void generate()}>
              Try again
            </Button>
          }
        />
      ) : null}

      <section
        aria-labelledby="overview-title"
        className="rounded-2xl border border-border bg-surface p-5"
      >
        <h3 id="overview-title" className="text-sm font-semibold text-fg">
          Overview
        </h3>
        <div aria-live="polite" aria-busy={running}>
          {running ? (
            job.overviewDraft ? (
              <p
                lang={language}
                dir="auto"
                className="typing-caret mt-2 text-sm leading-relaxed text-fg-muted"
              >
                {job.overviewDraft}
              </p>
            ) : (
              <div className="mt-3 space-y-2" role="status" aria-label="Generating overview">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-11/12" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            )
          ) : (
            <p
              lang={insights?.language ?? "en"}
              dir="auto"
              className="mt-2 text-sm leading-relaxed text-fg-muted"
            >
              {insights?.overview ?? "Explanations haven't been generated for this report yet."}
            </p>
          )}
        </div>
      </section>

      {abnormal.length === 0 ? (
        <EmptyState
          icon={<HeartPulse className="size-5" />}
          title="Everything is within range"
          description="None of the markers in this report are outside their reference ranges."
        />
      ) : running ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
          role="status"
          aria-label="Generating explanations"
        >
          {abnormal.slice(0, 4).map((m) => (
            <div key={m.id} className="space-y-3 rounded-2xl border border-border bg-surface p-5">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {abnormal.map((marker, i) => {
            const insight = insights?.markers.find((item) => item.name === marker.displayName);
            return (
              <Reveal key={marker.id} delay={Math.min(i, 6) * 0.04}>
                <article
                  aria-labelledby={`insight-${marker.id}`}
                  className="h-full space-y-4 rounded-2xl border border-border bg-surface p-5"
                >
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 id={`insight-${marker.id}`} className="font-semibold text-fg">
                        {marker.displayName}
                      </h4>
                      <p className="text-sm text-fg-muted tabular-nums">
                        {formatMarkerValue(marker)}
                      </p>
                    </div>
                    <StatusBadge status={marker.status} severity={marker.severity} />
                  </header>
                  {insight ? (
                    <div lang={insights?.language ?? "en"} dir="auto" className="space-y-4">
                      <p className="text-sm leading-relaxed text-fg-muted">
                        {insight.whatItMeasures}
                      </p>
                      <List
                        title="Common causes"
                        icon={<HeartPulse aria-hidden className="size-4 text-accent" />}
                        items={insight.commonCauses}
                      />
                      <List
                        title="Lifestyle factors"
                        icon={<Leaf aria-hidden className="size-4 text-normal" />}
                        items={insight.lifestyleFactors}
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-fg-muted">No explanation available yet.</p>
                  )}
                </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
