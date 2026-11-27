import type { LabMarker, OrganSystem, Severity } from "./schemas";
import { isOutOfRange, maxSeverity } from "./status";

/** Organ systems rendered in the 3D body ("other" has no organ). */
export const BODY_ORGANS = ["liver", "kidneys", "heart", "blood", "thyroid", "metabolic"] as const;
export type BodyOrgan = (typeof BODY_ORGANS)[number];

export const ORGAN_LABELS: Readonly<Record<OrganSystem, string>> = {
  liver: "Liver",
  kidneys: "Kidneys",
  heart: "Heart & lipids",
  blood: "Blood cells",
  thyroid: "Thyroid",
  metabolic: "Metabolism",
  other: "Other",
};

export interface OrganActivity {
  organ: BodyOrgan;
  severity: Severity;
  /** 0..1 glow intensity used by the 3D scene. */
  intensity: number;
  /** Dominant direction of the abnormal markers, used for colour. */
  direction: "low" | "high" | "mixed" | "none";
  abnormalMarkers: string[];
  totalMarkers: number;
}

const INTENSITY: Readonly<Record<Severity, number>> = {
  none: 0,
  mild: 0.45,
  moderate: 0.75,
  severe: 1,
};

export function computeOrganActivity(
  markers: readonly LabMarker[],
): Record<BodyOrgan, OrganActivity> {
  const result = {} as Record<BodyOrgan, OrganActivity>;
  for (const organ of BODY_ORGANS) {
    const organMarkers = markers.filter((m) => m.organ === organ);
    const abnormal = organMarkers.filter((m) => isOutOfRange(m.status));
    const severity = maxSeverity(abnormal.map((m) => m.severity));
    const hasLow = abnormal.some((m) => m.status === "low");
    const hasHigh = abnormal.some((m) => m.status !== "low");
    result[organ] = {
      organ,
      severity,
      intensity: INTENSITY[severity],
      direction: hasLow && hasHigh ? "mixed" : hasLow ? "low" : hasHigh ? "high" : "none",
      abnormalMarkers: abnormal.map((m) => m.displayName),
      totalMarkers: organMarkers.length,
    };
  }
  return result;
}
