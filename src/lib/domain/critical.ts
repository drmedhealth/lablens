import type { LabMarker } from "./schemas";
import { normaliseUnit } from "./trends";

/**
 * Conservative "critical value" thresholds, loosely based on common hospital
 * laboratory alert lists. They are deliberately coarse: the goal is only to
 * tell the user to contact a clinician promptly, never to diagnose. A threshold
 * is applied only when the printed unit is recognised, so a value is never
 * compared against limits for the wrong unit.
 */
interface CriticalLimit {
  /** Canonical units (see `normaliseUnit`) the limits apply to. */
  units: readonly string[];
  /** Values at or below this are critical. */
  low: number | null;
  /** Values at or above this are critical. */
  high: number | null;
}

const CELL_COUNT_UNITS = ["10^9/l"];

export const CRITICAL_LIMITS: Readonly<Record<string, readonly CriticalLimit[]>> = {
  potassium: [{ units: ["mmol/l", "meq/l"], low: 2.8, high: 6.2 }],
  sodium: [{ units: ["mmol/l", "meq/l"], low: 120, high: 160 }],
  glucose: [
    { units: ["mg/dl"], low: 50, high: 450 },
    { units: ["mmol/l"], low: 2.8, high: 25 },
  ],
  hemoglobin: [
    { units: ["g/dl"], low: 7, high: 20 },
    { units: ["g/l"], low: 70, high: 200 },
  ],
  platelets: [{ units: CELL_COUNT_UNITS, low: 20, high: 1000 }],
  wbc: [{ units: CELL_COUNT_UNITS, low: 2, high: 30 }],
};

export interface CriticalFinding {
  marker: LabMarker;
  direction: "low" | "high";
  /** "threshold" when LabLens's own limits matched, "lab" when the lab printed a critical flag. */
  source: "threshold" | "lab";
}

/** Returns the finding for one marker, or null when it is not a critical value. */
export function criticalFinding(marker: LabMarker): CriticalFinding | null {
  if (marker.flag === "critical_low") return { marker, direction: "low", source: "lab" };
  if (marker.flag === "critical_high") return { marker, direction: "high", source: "lab" };
  if (marker.value == null || !marker.key) return null;

  const unit = normaliseUnit(marker.unit);
  const limit = CRITICAL_LIMITS[marker.key]?.find((l) => l.units.includes(unit));
  if (!limit) return null;
  if (limit.low != null && marker.value <= limit.low) {
    return { marker, direction: "low", source: "threshold" };
  }
  if (limit.high != null && marker.value >= limit.high) {
    return { marker, direction: "high", source: "threshold" };
  }
  return null;
}

/** All markers in a report that warrant a "contact a clinician promptly" callout. */
export function findCriticalValues(markers: readonly LabMarker[]): CriticalFinding[] {
  return markers.flatMap((m) => {
    const finding = criticalFinding(m);
    return finding ? [finding] : [];
  });
}

export const CRITICAL_HEADLINE = "Some results may need prompt medical attention";
export const CRITICAL_DETAIL =
  "One or more values are far outside the usual range. First check them against your original " +
  "report, because AI extraction can make mistakes. If they are correct, contact your doctor or " +
  "the lab promptly, today if possible. If you feel unwell, seek urgent care or call emergency services.";
