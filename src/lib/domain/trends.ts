import { normaliseName } from "./catalogue";
import type { LabMarker, LabReport, MarkerStatus, OrganSystem } from "./schemas";
import { rangeDeviation } from "./status";

export interface TrendPoint {
  reportId: string;
  date: string;
  value: number;
  status: MarkerStatus;
}

export type TrendAssessment = "improving" | "worsening" | "stable";

export interface TrendDelta {
  absolute: number;
  /** null when the previous value was 0. */
  percent: number | null;
  direction: "up" | "down" | "flat";
  assessment: TrendAssessment;
}

export interface TrendSeries {
  id: string;
  label: string;
  unit: string | null;
  organ: OrganSystem;
  referenceLow: number | null;
  referenceHigh: number | null;
  points: TrendPoint[];
  latestStatus: MarkerStatus;
  delta: TrendDelta;
}

const FLAT_THRESHOLD_PERCENT = 2;

/**
 * Identity used to group a marker across reports: the catalogue key when known,
 * otherwise the normalised printed name (never empty, so unrelated unknown
 * markers can't merge into one series).
 */
export function markerIdentity(marker: Pick<LabMarker, "key" | "name" | "id">): string {
  if (marker.key) return marker.key;
  const name = normaliseName(marker.name);
  return name ? `name:${name}` : `id:${marker.id}`;
}

/** Different spellings of the same unit (numerically identical, no conversion needed). */
const UNIT_SYNONYMS: Readonly<Record<string, string>> = {
  "iu/l": "u/l",
  "10^3/ul": "10^9/l",
  "10*3/ul": "10^9/l",
  "x10^3/ul": "10^9/l",
  "x10^9/l": "10^9/l",
  "10*9/l": "10^9/l",
  "k/ul": "10^9/l",
  "thou/ul": "10^9/l",
  "10^6/ul": "10^12/l",
  "x10^6/ul": "10^12/l",
  "x10^12/l": "10^12/l",
  "m/ul": "10^12/l",
};

/**
 * Canonical form of a unit for comparing reports: case, spacing, micro-sign
 * variants (U+00B5 / U+03BC) and common equivalent spellings are unified.
 */
export function normaliseUnit(unit: string | null): string {
  const compact = (unit ?? "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[µμ]/g, "u")
    .replace(/[×]/g, "x");
  return UNIT_SYNONYMS[compact] ?? compact;
}

export function computeDelta(
  previous: number,
  latest: number,
  range: { low: number | null; high: number | null },
): TrendDelta {
  const absolute = latest - previous;
  const percent = previous === 0 ? null : (absolute / Math.abs(previous)) * 100;
  const isFlat = absolute === 0 || (percent != null && Math.abs(percent) < FLAT_THRESHOLD_PERCENT);
  const direction = isFlat ? "flat" : absolute > 0 ? "up" : "down";

  const before = rangeDeviation(previous, range);
  const after = rangeDeviation(latest, range);
  let assessment: TrendAssessment = "stable";
  if (!isFlat && after < before) assessment = "improving";
  else if (!isFlat && after > before) assessment = "worsening";

  return { absolute, percent, direction, assessment };
}

/**
 * Builds one series per marker that has numeric values in at least two reports.
 * Points with a unit different from the latest report are skipped so the
 * chart never mixes units. Series are ordered with out-of-range markers first.
 */
export function buildTrendSeries(reports: readonly LabReport[]): TrendSeries[] {
  const sorted = [...reports].sort((a, b) => a.date.localeCompare(b.date));
  const groups = new Map<string, { marker: LabMarker; report: LabReport }[]>();

  for (const report of sorted) {
    for (const marker of report.markers) {
      if (marker.value == null) continue;
      const id = markerIdentity(marker);
      const list = groups.get(id) ?? [];
      list.push({ marker, report });
      groups.set(id, list);
    }
  }

  const series: TrendSeries[] = [];
  for (const [id, entries] of groups) {
    const latest = entries.at(-1);
    if (!latest) continue;
    const unit = normaliseUnit(latest.marker.unit);
    const points: TrendPoint[] = entries
      .filter((e) => normaliseUnit(e.marker.unit) === unit && e.marker.value != null)
      .map((e) => ({
        reportId: e.report.id,
        date: e.report.date,
        value: e.marker.value as number,
        status: e.marker.status,
      }));
    if (points.length < 2) continue;

    const last = points.at(-1) as TrendPoint;
    const prev = points.at(-2) as TrendPoint;
    const range = { low: latest.marker.referenceLow, high: latest.marker.referenceHigh };
    series.push({
      id,
      label: latest.marker.displayName,
      unit: latest.marker.unit,
      organ: latest.marker.organ,
      referenceLow: range.low,
      referenceHigh: range.high,
      points,
      latestStatus: last.status,
      delta: computeDelta(prev.value, last.value, range),
    });
  }

  const outOfRangeFirst = (s: TrendSeries) => (s.latestStatus === "normal" ? 1 : 0);
  return series.sort(
    (a, b) => outOfRangeFirst(a) - outOfRangeFirst(b) || a.label.localeCompare(b.label),
  );
}
