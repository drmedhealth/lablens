import type { LabFlag, MarkerStatus, Severity } from "./schemas";

export interface ReferenceRange {
  low: number | null;
  high: number | null;
  /** The printed lower bound is strict ("> 40"): a value equal to it is out of range. */
  lowExclusive?: boolean;
  /** The printed upper bound is strict ("< 5"): a value equal to it is out of range. */
  highExclusive?: boolean;
}

const NUMBER = String.raw`-?\d+(?:[.,]\d+)*`;

const THOUSANDS = /^-?[1-9]\d{0,2}(?:,\d{3})+$/;

/**
 * Parses a printed number. A comma is a decimal separator ("3,5") unless it
 * looks like a thousands separator ("150,000", "1,250,000") and the context
 * hasn't already shown that commas are decimals.
 */
function toNumber(raw: string, decimalComma = false): number {
  if (!decimalComma && THOUSANDS.test(raw)) return Number(raw.replace(/,/g, ""));
  return Number(raw.replace(",", "."));
}

/** True when a number can only be read with a decimal comma ("0,5", "3,25"). */
function isDecimalComma(raw: string): boolean {
  return raw.includes(",") && !THOUSANDS.test(raw);
}

const STRICT_UPPER = new Set(["<", "less than", "below", "under"]);
const STRICT_LOWER = new Set([">", "greater than", "above", "over"]);

/**
 * Parses a printed reference range such as "7-56", "0.74 – 1.35", "<200",
 * "> 40", "≥60" or "Up to 5.0". Returns nulls for bounds it cannot read.
 * Strict one-sided bounds ("<5", "> 40", "less than 5") are marked exclusive.
 */
export function parseReferenceRange(text: string | null | undefined): ReferenceRange {
  if (!text) return { low: null, high: null };
  const t = text.trim().toLowerCase();

  const between = t.match(new RegExp(`(${NUMBER})\\s*(?:-|–|—|to)\\s*(${NUMBER})`));
  if (between?.[1] && between[2]) {
    // "0,500 - 1,200": the low side proves commas are decimals, so 1,200 is 1.2.
    const decimalComma = isDecimalComma(between[1]) || isDecimalComma(between[2]);
    return { low: toNumber(between[1], decimalComma), high: toNumber(between[2], decimalComma) };
  }
  const upper = t.match(new RegExp(`(<=|=<|≤|<|up to|less than|below|under)\\s*(${NUMBER})`));
  if (upper?.[1] && upper[2]) {
    const range: ReferenceRange = { low: null, high: toNumber(upper[2]) };
    if (STRICT_UPPER.has(upper[1])) range.highExclusive = true;
    return range;
  }

  const lower = t.match(new RegExp(`(>=|=>|≥|>|greater than|above|over|at least)\\s*(${NUMBER})`));
  if (lower?.[1] && lower[2]) {
    const range: ReferenceRange = { low: toNumber(lower[2]), high: null };
    if (STRICT_LOWER.has(lower[1])) range.lowExclusive = true;
    return range;
  }

  return { low: null, high: null };
}

/**
 * Resolves the numeric range. Explicit bounds win; a bound the model left null
 * is filled from a two-sided printed range, and strictness comes from the
 * printed text when it agrees with the bound.
 */
export function resolveRange(input: {
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceText: string | null;
}): ReferenceRange {
  const parsed = parseReferenceRange(input.referenceText);
  const hasExplicit = input.referenceLow != null || input.referenceHigh != null;
  // Borrow a missing bound only from a two-sided printed range, so "<200" plus an
  // explicit low never invents a range the lab didn't print.
  const twoSided = parsed.low != null && parsed.high != null;
  const low = hasExplicit ? (input.referenceLow ?? (twoSided ? parsed.low : null)) : parsed.low;
  const high = hasExplicit ? (input.referenceHigh ?? (twoSided ? parsed.high : null)) : parsed.high;
  const range: ReferenceRange = { low, high };
  if (parsed.lowExclusive && low != null && low === parsed.low) range.lowExclusive = true;
  if (parsed.highExclusive && high != null && high === parsed.high) range.highExclusive = true;
  return range;
}

/** Deviation reported for a value sitting exactly on a strict bound. */
const BOUNDARY_DEVIATION = 1e-6;

/**
 * How far outside the range a value is, relative to the range width
 * (or to the single bound when only one exists). 0 when inside the range.
 * Bounds are inclusive unless marked exclusive.
 */
export function rangeDeviation(value: number, range: ReferenceRange): number {
  const { low, high } = range;
  const width = low != null && high != null && high > low ? high - low : null;
  if (low != null && value < low) return (low - value) / (width ?? (Math.abs(low) || 1));
  if (high != null && value > high) return (value - high) / (width ?? (Math.abs(high) || 1));
  if ((range.lowExclusive && value === low) || (range.highExclusive && value === high)) {
    return BOUNDARY_DEVIATION;
  }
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

export type QualitativeResult = "positive" | "negative";

const NEGATIVE_RESULT =
  /\b(?:negative|neg|non[-\s]?reactive|not\s+detected|undetected|none\s+detected|absent|nil)\b/i;
const POSITIVE_RESULT = /\b(?:positive|pos|reactive|detected|present)\b/i;
/** Blood group results ("B Positive", "Rh positive") are not abnormal findings. */
const BLOOD_GROUP = /\b(?:blood\s*(?:group|type)|abo|rh(?:esus)?(?:\s*(?:factor|type|d))?)\b/i;

/** Reads a qualitative result such as "Positive", "Non-reactive" or "Not detected". */
export function classifyQualitative(text: string | null | undefined): QualitativeResult | null {
  if (!text) return null;
  if (NEGATIVE_RESULT.test(text)) return "negative";
  if (POSITIVE_RESULT.test(text)) return "positive";
  return null;
}

/**
 * Status for a non-numeric result with no printed flag: Positive/Reactive/Detected
 * is abnormal and Negative/Non-reactive/Not detected is normal, unless the printed
 * reference says the opposite is expected (e.g. reference "Positive").
 */
export function qualitativeStatus(input: {
  valueText?: string | null;
  referenceText?: string | null;
  name?: string | null;
}): StatusResult | null {
  if (input.name && BLOOD_GROUP.test(input.name)) return null;
  const result = classifyQualitative(input.valueText);
  if (!result) return null;
  const expected = classifyQualitative(input.referenceText) ?? "negative";
  return result === expected
    ? { status: "normal", severity: "none" }
    : { status: "abnormal", severity: "mild" };
}

/**
 * Computes status and severity. Numeric comparison against the reference range
 * wins; the lab's printed flag is used as a fallback and to mark critical values.
 * Non-numeric results without a flag are read as qualitative (Positive/Negative).
 */
export function computeStatus(input: {
  value: number | null;
  valueText?: string | null;
  name?: string | null;
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceText: string | null;
  flag: LabFlag | null;
}): StatusResult {
  const range = resolveRange(input);
  const hasRange = range.low != null || range.high != null;

  if (input.value == null && input.flag == null) {
    const qualitative = qualitativeStatus(input);
    if (qualitative) return qualitative;
  }
  if (input.value == null || !hasRange) return statusFromFlag(input.flag);

  const deviation = rangeDeviation(input.value, range);
  if (deviation === 0) return { status: "normal", severity: "none" };

  const belowLow =
    range.low != null &&
    (input.value < range.low || (range.lowExclusive === true && input.value === range.low));
  const status: MarkerStatus = belowLow ? "low" : "high";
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
  const inclusive = /≤|≥|<=|>=|=<|=>|up to|at least/i.test(input.referenceText ?? "");
  if (low != null && high != null) return `${low} – ${high}`;
  if (high != null) return `${inclusive ? "≤" : "<"} ${high}`;
  if (low != null) return `${inclusive ? "≥" : ">"} ${low}`;
  return input.referenceText ?? "—";
}
