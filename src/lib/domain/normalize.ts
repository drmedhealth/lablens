import { findMarkerReference } from "./catalogue";
import {
  IsoDateSchema,
  type Extraction,
  type ExtractedMarker,
  type LabMarker,
  type LabReport,
} from "./schemas";
import { criticalFinding } from "./critical";
import { computeStatus, isOutOfRange, resolveRange } from "./status";

export interface NormaliseOptions {
  source: LabReport["source"];
  fileName: string | null;
  /** Injected for deterministic tests. */
  now?: Date;
  createId?: () => string;
}

const defaultId = (): string => crypto.randomUUID();

/** Formats a date as YYYY-MM-DD in local time. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** True when YYYY-MM-DD names a real calendar day (rejects 2024-02-30, 2024-13-01). */
export function isRealIsoDate(iso: string): boolean {
  if (!IsoDateSchema.safeParse(iso).success) return false;
  const [y = 0, m = 0, d = 0] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Normalises a printed collection date to YYYY-MM-DD; falls back to `fallback`.
 * A leading calendar date ("2024-03-05", "2024-03-05T23:30:00Z") is kept as
 * printed and never shifted by a timezone conversion. Ambiguous numeric formats
 * such as "03/05/2024" (month-first vs. day-first) are not guessed.
 */
export function coerceReportDate(raw: string | null, fallback: Date): string {
  if (raw) {
    const trimmed = raw.trim();
    const isoPrefix = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(trimmed)?.[1];
    if (isoPrefix) return isRealIsoDate(isoPrefix) ? isoPrefix : toIsoDate(fallback);
    // Dates with a month name ("5 March 2024", "Mar 5, 2024") are unambiguous.
    if (/[a-z]{3}/i.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) return toIsoDate(parsed);
    }
  }
  return toIsoDate(fallback);
}

export function normaliseMarker(marker: ExtractedMarker, id: string): LabMarker {
  const reference = findMarkerReference(marker.name);
  const range = resolveRange(marker);
  const { status, severity } = computeStatus(marker);
  const name = marker.name.trim();
  const normalised: LabMarker = {
    ...marker,
    name,
    referenceLow: range.low,
    referenceHigh: range.high,
    id,
    key: reference?.key ?? null,
    displayName: reference?.label ?? name,
    organ: reference?.organ ?? "other",
    status,
    severity,
  };
  // A critical value is always shown as severe, even when the printed range is
  // missing or the deviation alone would rate it lower.
  const critical = criticalFinding(normalised);
  if (
    critical &&
    (critical.source === "threshold" || isOutOfRange(status) || status === "unknown")
  ) {
    return {
      ...normalised,
      status: isOutOfRange(status) ? status : critical.direction,
      severity: "severe",
    };
  }
  return normalised;
}

/** Turns raw model output (or bundled sample data) into a stored LabReport. */
export function normaliseExtraction(extraction: Extraction, options: NormaliseOptions): LabReport {
  const now = options.now ?? new Date();
  const createId = options.createId ?? defaultId;
  const markers = extraction.markers
    .filter((m) => m.name.trim().length > 0 && m.valueText.trim().length > 0)
    .map((m) => normaliseMarker(m, createId()));

  return {
    id: createId(),
    date: coerceReportDate(extraction.reportDate, now),
    createdAt: now.toISOString(),
    labName: extraction.labName?.trim() || null,
    fileName: options.fileName,
    source: options.source,
    markers,
    insights: null,
  };
}
