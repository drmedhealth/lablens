import type { LabFlag, MarkerStatus, Severity } from "./schemas";

export interface ReferenceRange {
  low: number | null;
  high: number | null;
}

const NUMBER = String.raw`-?\d+(?:[.,]\d+)?`;

function toNumber(raw: string): number {
  return Number(raw.replace(",", "."));
}

/**
 * Parses a printed reference range such as "7-56", "0.74 – 1.35", "<200",
 * "> 40", "≥60" or "Up to 5.0". Returns nulls for bounds it cannot read.
 */
export function parseReferenceRange(text: string | null | undefined): ReferenceRange {
  if (!text) return { low: null, high: null };
  const t = text.trim().toLowerCase();

  const between = t.match(new RegExp(`(${NUMBER})\\s*(?:-|–|—|to)\\s*(${NUMBER})`));
  if (between?.[1] && between[2]) {
    return { low: toNumber(between[1]), high: toNumber(between[2]) };
  }
  const upper = t.match(new RegExp(`(?:<=?|≤|up to|less than|below)\\s*(${NUMBER})`));
  if (upper?.[1]) return { low: null, high: toNumber(upper[1]) };

  const lower = t.match(new RegExp(`(?:>=?|≥|greater than|above|over)\\s*(${NUMBER})`));
  if (lower?.[1]) return { low: toNumber(lower[1]), high: null };

  return { low: null, high: null };
}

/** Resolves the numeric range, preferring explicit bounds over printed text. */
export function resolveRange(input: {
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceText: string | null;
}): ReferenceRange {
  if (input.referenceLow != null || input.referenceHigh != null) {
    return { low: input.referenceLow, high: input.referenceHigh };
  }
  return parseReferenceRange(input.referenceText);
}

/**
 * How far outside the range a value is, relative to the range width
 * (or to the single bound when only one exists). 0 when inside the range.
 */
export function rangeDeviation(value: number, range: ReferenceRange): number {
  const { low, high } = range;
  const width = low != null && high != null && high > low ? high - low : null;
  if (low != null && value < low) return (low - value) / (width ?? (Math.abs(low) || 1));
  if (high != null && value > high) return (value - high) / (width ?? (Math.abs(high) || 1));
  return 0;
}

export function severityFromDeviation(deviation: number): Severity {
  if (deviation <= 0) return "none";
  if (deviation <= 0.25) return "mild";
  if (deviation <= 0.75) return "moderate";
  return "severe";
}

export interface StatusResult {
  status: MarkerStatus;
  severity: Severity;
}

function statusFromFlag(flag: LabFlag | null): StatusResult {
  switch (flag) {
    case "critical_low":
      return { status: "low", severity: "severe" };
    case "critical_high":
      return { status: "high", severity: "severe" };
    case "low":
      return { status: "low", severity: "mild" };
    case "high":
      return { status: "high", severity: "mild" };
    case "abnormal":
      return { status: "abnormal", severity: "mild" };
    case "normal":
      return { status: "normal", severity: "none" };
    default:
      return { status: "unknown", severity: "none" };
  }
}

/**
 * Computes status and severity. Numeric comparison against the reference range
 * wins; the lab's printed flag is used as a fallback and to mark critical values.
 */
export function computeStatus(input: {
  value: number | null;
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceText: string | null;
  flag: LabFlag | null;
}): StatusResult {
  const range = resolveRange(input);
  const hasRange = range.low != null || range.high != null;

  if (input.value == null || !hasRange) return statusFromFlag(input.flag);

  const deviation = rangeDeviation(input.value, range);
  if (deviation === 0) return { status: "normal", severity: "none" };

  const status: MarkerStatus = range.low != null && input.value < range.low ? "low" : "high";
  const isCritical = input.flag === "critical_low" || input.flag === "critical_high";
  return { status, severity: isCritical ? "severe" : severityFromDeviation(deviation) };
}

export function isOutOfRange(status: MarkerStatus): boolean {
  return status === "low" || status === "high" || status === "abnormal";
}

export const SEVERITY_RANK: Readonly<Record<Severity, number>> = {
  none: 0,
  mild: 1,
  moderate: 2,
  severe: 3,
};

export function maxSeverity(severities: readonly Severity[]): Severity {
  return severities.reduce<Severity>(
    (worst, s) => (SEVERITY_RANK[s] > SEVERITY_RANK[worst] ? s : worst),
    "none",
  );
}

/** Human-readable reference range, e.g. "7 – 56", "< 200", "> 40". */
export function formatRange(input: {
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceText: string | null;
}): string {
  const { low, high } = resolveRange(input);
  if (low != null && high != null) return `${low} – ${high}`;
  if (high != null) return `< ${high}`;
  if (low != null) return `> ${low}`;
  return input.referenceText ?? "—";
}
