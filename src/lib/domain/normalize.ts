import { findMarkerReference } from "./catalogue";
import {
  IsoDateSchema,
  type Extraction,
  type ExtractedMarker,
  type LabMarker,
  type LabReport,
} from "./schemas";
import { computeStatus, resolveRange } from "./status";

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

/** Accepts YYYY-MM-DD or anything Date can parse; falls back to `fallback`. */
export function coerceReportDate(raw: string | null, fallback: Date): string {
  if (raw) {
    const trimmed = raw.trim();
    if (IsoDateSchema.safeParse(trimmed).success) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return toIsoDate(parsed);
  }
  return toIsoDate(fallback);
}

export function normaliseMarker(marker: ExtractedMarker, id: string): LabMarker {
  const reference = findMarkerReference(marker.name);
  const range = resolveRange(marker);
  const { status, severity } = computeStatus(marker);
  const name = marker.name.trim();
  return {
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
