import { findMarkerReference } from "./catalogue";
import {
  IsoDateSchema,
  type DateSource,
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
  sourceHash?: string | null;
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
 * Parses a printed collection date to YYYY-MM-DD, or null when it is missing,
 * invalid or ambiguous. A leading calendar date ("2024-03-05",
 * "2024-03-05T23:30:00Z") is kept as printed and never shifted by a timezone
 * conversion. Numeric day/month dates are accepted only when one part is > 12
 * ("25/03/2024"); "03/05/2024" (month-first vs. day-first) is not guessed.
 */
export function parseReportDate(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const isoPrefix = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(trimmed)?.[1];
  if (isoPrefix) return isRealIsoDate(isoPrefix) ? isoPrefix : null;

  const numeric = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(trimmed);
  if (numeric) {
    const [a, b, year] = [Number(numeric[1]), Number(numeric[2]), numeric[3] ?? ""];
    let day: number | null = null;
    let month: number | null = null;
    if (a > 12 && b <= 12) [day, month] = [a, b];
    else if (b > 12 && a <= 12) [day, month] = [b, a];
    else if (a === b) [day, month] = [a, b];
    if (day == null || month == null) return null;
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return isRealIsoDate(iso) ? iso : null;
  }

  // Dates with a month name ("5 March 2024", "Mar 5, 2024") are unambiguous.
  if (/[a-z]{3}/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return toIsoDate(parsed);
  }
  return null;
}

/** The report date plus where it came from; missing or ambiguous dates are estimated. */
export function resolveReportDate(
  raw: string | null,
  fallback: Date,
): { date: string; source: DateSource } {
  const parsed = parseReportDate(raw);
  return parsed
    ? { date: parsed, source: "report" }
    : { date: toIsoDate(fallback), source: "estimated" };
}

/** Normalises a printed collection date to YYYY-MM-DD; falls back to `fallback`. */
export function coerceReportDate(raw: string | null, fallback: Date): string {
  return resolveReportDate(raw, fallback).date;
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
    userEdited: false,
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

  const reportDate = resolveReportDate(extraction.reportDate, now);
  return {
    id: createId(),
    date: reportDate.date,
    dateSource: reportDate.source,
    createdAt: now.toISOString(),
    labName: extraction.labName?.trim() || null,
    fileName: options.fileName,
    sourceHash: options.sourceHash ?? null,
    source: options.source,
    markers,
    insights: null,
  };
}
