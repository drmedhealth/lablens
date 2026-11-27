"use client";

import { Pencil, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ORGAN_LABELS } from "@/lib/domain/organs";
import type { LabMarker, LabReport } from "@/lib/domain/schemas";
import {
  SEVERITY_RANK,
  formatRange,
  isOutOfRange,
  rangeDeviation,
  resolveRange,
} from "@/lib/domain/status";
import { formatMarkerValue } from "@/lib/domain/summary";
import { cn } from "@/lib/utils/cn";
import { withTypicalRange, type TypicalRangeMarker } from "@/lib/domain/typicalRanges";
import { toDisplayMarker, type DisplayMarker } from "@/lib/domain/units";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

import { EditMarkerDialog } from "./EditMarkerDialog";
import { UnitToggle } from "./UnitToggle";

type View = "all" | "flagged";

/** Where the value sits relative to the reference range (0..1 track, range in the middle third). */
function RangeBar({ marker }: { marker: LabMarker }) {
  const range = resolveRange(marker);
  if (marker.value == null || (range.low == null && range.high == null)) {
    return <span className="text-xs text-fg-subtle">—</span>;
  }
  const low = range.low ?? 0;
  const high = range.high ?? low * 2;
  const width = high - low || Math.abs(high) || 1;
  // Map [low - width, high + width] onto [0, 1]; the normal band spans 1/3..2/3.
  const position = Math.min(1, Math.max(0, (marker.value - (low - width)) / (width * 3)));
  const outside = rangeDeviation(marker.value, range) > 0;
  return (
    <div className="relative h-2 w-24" aria-hidden>
      <div className="absolute inset-0 rounded-full bg-surface-muted" />
      <div className="absolute inset-y-0 left-1/3 w-1/3 border-x border-normal/30 bg-normal-soft" />
      <div
        className={cn(
          "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface",
          outside ? (marker.status === "low" ? "bg-low" : "bg-high") : "bg-normal",
          marker.severity === "severe" && "bg-severe",
        )}
        style={{ left: `${position * 100}%` }}
      />
    </div>
  );
}

type RowMarker = DisplayMarker<TypicalRangeMarker>;

function referenceLabel(m: LabMarker): string {
  return `${formatRange(m)}${m.unit ? ` ${m.unit}` : ""}`;
}

function TypicalNote({ marker }: { marker: RowMarker }) {
  if (!marker.typicalRange) return null;
  return (
    <span className="mt-0.5 block text-xs font-normal text-high">
      Typical range, not from your lab
    </span>
  );
}

function markerSubtitle(m: RowMarker): string {
  const converted = m.convertedFrom
    ? ` · Converted from ${m.convertedFrom.valueText}${m.convertedFrom.unit ? ` ${m.convertedFrom.unit}` : ""}`
    : "";
  return `${m.displayName !== m.name ? `${m.name} · ` : ""}${ORGAN_LABELS[m.organ]}${
    m.userEdited ? " · Edited by you" : ""
  }${converted}`;
}

/** Stacked cards used below the `sm` breakpoint instead of the wide table. */
function MarkerCards({
  rows,
  caption,
  onEdit,
}: {
  rows: RowMarker[];
  caption: string;
  onEdit: ((id: string) => void) | null;
}) {
  return (
    <ul aria-label={caption} className="space-y-2 sm:hidden">
      {rows.map((m) => (
        <li key={m.id} className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className={cn("text-fg", isOutOfRange(m.status) ? "font-semibold" : "font-medium")}
              >
                {m.displayName}
              </p>
              <p className="text-xs text-fg-subtle">{markerSubtitle(m)}</p>
            </div>
            <StatusBadge status={m.status} severity={m.severity} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-fg-muted">Result</dt>
              <dd className="font-medium text-fg tabular-nums">{formatMarkerValue(m)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Reference range</dt>
              <dd className="text-fg tabular-nums">
                {referenceLabel(m)}
                <TypicalNote marker={m} />
              </dd>
            </div>
          </dl>
          {onEdit ? (
            <Button
              size="sm"
              variant="ghost"
              className="mt-2 -ml-2"
              leftIcon={<Pencil aria-hidden className="size-4" />}
              aria-label={`Correct ${m.displayName}`}
              onClick={() => onEdit(m.id)}
            >
              Correct
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function ResultsTable({ report }: { report: LabReport }) {
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const editable = report.source === "upload";
  const editing = report.markers.find((m) => m.id === editingId) ?? null;
  const organFilter = useUiStore((s) => s.organFilter);
  const unitSystem = useSettingsStore((s) => s.unitSystem);
  const profile = useSettingsStore((s) => s.profile);
  const setOrganFilter = useUiStore((s) => s.setOrganFilter);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return report.markers
      .filter((m) => view === "all" || isOutOfRange(m.status))
      .filter((m) => !organFilter || m.organ === organFilter)
      .filter(
        (m) => !q || m.displayName.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
      )
      .sort((a, b) =>
        view === "flagged" ? SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] : 0,
      )
      .map((m) => toDisplayMarker(withTypicalRange(m, profile), unitSystem));
  }, [report, view, query, organFilter, unitSystem, profile]);

  const flaggedCount = report.markers.filter((m) => isOutOfRange(m.status)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl<View>
          label="Show markers"
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: `All (${report.markers.length})` },
            { value: "flagged", label: `Out of range (${flaggedCount})` },
          ]}
        />
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search markers"
            aria-label="Search markers"
            className="h-9 w-full rounded-xl border border-border bg-surface pr-3 pl-9 text-sm text-fg placeholder:text-fg-subtle"
          />
        </div>
        <UnitToggle />
        {organFilter ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setOrganFilter(null)}
            aria-label={`Clear ${ORGAN_LABELS[organFilter]} filter`}
          >
            {ORGAN_LABELS[organFilter]}
            <X aria-hidden className="size-3.5" />
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Search className="size-5" />}
          title="No markers match"
          description="Try clearing the search or the organ filter."
        />
      ) : (
        <>
          <MarkerCards
            rows={rows}
            caption={`Lab results for ${report.date}`}
            onEdit={editable ? setEditingId : null}
          />
          <div className="hidden overflow-x-auto rounded-2xl border border-border sm:block">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">
                Lab results for {report.date}. {rows.length} markers shown.
              </caption>
              <thead className="bg-surface-muted text-left text-xs tracking-wide text-fg-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Marker
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Result
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Reference
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-semibold md:table-cell">
                    Position
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  {editable ? (
                    <th scope="col" className="px-2 py-3">
                      <span className="sr-only">Correct</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {rows.map((m) => (
                  <tr
                    key={m.id}
                    className={cn(
                      "transition-colors hover:bg-surface-muted",
                      isOutOfRange(m.status) && "font-medium",
                    )}
                  >
                    <th scope="row" className="px-4 py-3 text-left font-medium">
                      <span className="block text-fg">{m.displayName}</span>
                      <span className="block text-xs font-normal text-fg-subtle">
                        {markerSubtitle(m)}
                      </span>
                    </th>
                    <td className="px-4 py-3 text-fg tabular-nums">{formatMarkerValue(m)}</td>
                    <td className="px-4 py-3 text-fg-muted tabular-nums">
                      {referenceLabel(m)}
                      <TypicalNote marker={m} />
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <RangeBar marker={m} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.status} severity={m.severity} />
                    </td>
                    {editable ? (
                      <td className="px-2 py-3 text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          aria-label={`Correct ${m.displayName}`}
                          onClick={() => setEditingId(m.id)}
                        >
                          <Pencil aria-hidden className="size-4" />
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <EditMarkerDialog reportId={report.id} marker={editing} onClose={() => setEditingId(null)} />
    </div>
  );
}
