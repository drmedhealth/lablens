"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, LineChart, Table2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ORGAN_LABELS } from "@/lib/domain/organs";
import type { LabReport } from "@/lib/domain/schemas";
import { buildTrendSeries, trendsEmptyReason, type TrendSeries } from "@/lib/domain/trends";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber, formatPercent } from "@/lib/utils/format";
import { UnitToggle } from "@/features/report/components/UnitToggle";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { TrendChart } from "./TrendChart";

const ASSESSMENT_TEXT = {
  improving: "Moving toward range",
  worsening: "Moving away from range",
  stable: "Stable",
} as const;

function DeltaBadge({ series }: { series: TrendSeries }) {
  const { delta } = series;
  const Icon =
    delta.direction === "up"
      ? ArrowUpRight
      : delta.direction === "down"
        ? ArrowDownRight
        : ArrowRight;
  const tone =
    delta.assessment === "improving"
      ? "text-normal"
      : delta.assessment === "worsening"
        ? "text-high"
        : "text-fg-muted";
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold tabular-nums", tone)}>
      <Icon aria-hidden className="size-3.5" />
      {delta.percent == null ? formatNumber(delta.absolute) : formatPercent(delta.percent)}
      <span className="sr-only">, {ASSESSMENT_TEXT[delta.assessment]}</span>
    </span>
  );
}

function DataTable({ series }: { series: TrendSeries }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <caption className="sr-only">{series.label} values by report date</caption>
        <thead className="bg-surface-muted text-left text-xs text-fg-muted uppercase">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Date
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Value
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-surface">
          {series.points.map((p) => (
            <tr key={p.reportId}>
              <th scope="row" className="px-3 py-2 text-left font-medium text-fg">
                {formatDate(p.date)}
              </th>
              <td className="px-3 py-2 text-fg tabular-nums">
                {formatNumber(p.value)} {series.unit ?? ""}
              </td>
              <td className="px-3 py-2">
                <StatusBadge status={p.status} severity="none" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TrendsPanel({ reports }: { reports: readonly LabReport[] }) {
  const unitSystem = useSettingsStore((s) => s.unitSystem);
  const series = useMemo(() => buildTrendSeries(reports, unitSystem), [reports, unitSystem]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const requestUpload = useUiStore((s) => s.requestUpload);

  const empty = trendsEmptyReason(reports, series);
  if (empty === "too-few-reports") {
    return (
      <EmptyState
        icon={<LineChart className="size-5" />}
        title="Trends need at least two reports"
        description="Upload another report from a different date. LabLens stores each one in this browser, keyed by date, and charts every marker that appears in both."
        action={<Button onClick={requestUpload}>Upload another report</Button>}
      />
    );
  }
  if (empty === "no-shared-markers") {
    return (
      <EmptyState
        icon={<LineChart className="size-5" />}
        title="No markers in common yet"
        description={`You have ${reports.length} reports, but no marker has a numeric result in at least two of them with a comparable unit. Trends appear once the same test is repeated.`}
        action={<Button onClick={requestUpload}>Upload another report</Button>}
      />
    );
  }

  const selected = series.find((s) => s.id === selectedId) ?? series[0];
  if (!selected) return null;
  const first = selected.points[0];
  const last = selected.points.at(-1);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <nav aria-label="Markers with history" className="max-h-[460px] overflow-y-auto pr-1">
        <ul className="space-y-1.5">
          {series.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={s.id === selected.id ? "true" : undefined}
                onClick={() => setSelectedId(s.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors",
                  s.id === selected.id
                    ? "border-accent bg-accent-soft"
                    : "border-border bg-surface hover:border-border-strong",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-fg">{s.label}</span>
                  <span className="block text-xs text-fg-subtle">{ORGAN_LABELS[s.organ]}</span>
                </span>
                <DeltaBadge series={s} />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section
        aria-labelledby="trend-title"
        className="space-y-4 rounded-2xl border border-border bg-surface p-5"
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="trend-title" className="text-lg font-semibold text-fg">
              {selected.label}
              {selected.unit ? (
                <span className="text-sm font-normal text-fg-muted"> ({selected.unit})</span>
              ) : null}
            </h3>
            <p className="text-sm text-fg-muted">
              {first && last
                ? `${formatNumber(first.value)} → ${formatNumber(last.value)} from ${formatDate(first.date)} to ${formatDate(last.date)} · ${ASSESSMENT_TEXT[selected.delta.assessment]}`
                : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <UnitToggle />
            <Button
              size="sm"
              variant="secondary"
              aria-pressed={showTable}
              leftIcon={
                showTable ? (
                  <LineChart aria-hidden className="size-4" />
                ) : (
                  <Table2 aria-hidden className="size-4" />
                )
              }
              onClick={() => setShowTable((v) => !v)}
            >
              {showTable ? "Show chart" : "Show table"}
            </Button>
          </div>
        </header>
        {selected.hiddenPoints > 0 ? (
          <p role="note" className="rounded-xl bg-surface-muted px-3 py-2 text-xs text-fg-muted">
            {selected.hiddenPoints} {selected.hiddenPoints === 1 ? "point" : "points"} hidden:
            different unit ({selected.hiddenUnits.join(", ")}) that LabLens can&apos;t convert, so
            they can&apos;t be drawn on the same scale.
          </p>
        ) : null}
        {showTable ? <DataTable series={selected} /> : <TrendChart series={selected} />}
      </section>
    </div>
  );
}
