import type { LabMarker, LabReport } from "./schemas";
import { markerIdentity } from "./trends";

export type DuplicateReason = "file" | "content";

export interface DuplicateMatch {
  report: LabReport;
  reason: DuplicateReason;
}

function resultKey(marker: LabMarker): string {
  return [
    markerIdentity(marker),
    marker.valueText.trim().toLowerCase(),
    (marker.unit ?? "").trim().toLowerCase(),
  ].join("|");
}

/** True when two marker lists hold the same results (order-insensitive). */
export function sameResults(a: readonly LabMarker[], b: readonly LabMarker[]): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  const left = a.map(resultKey).sort();
  const right = b.map(resultKey).sort();
  return left.every((key, i) => key === right[i]);
}

/**
 * Finds an existing report that the candidate duplicates: the same file bytes
 * (content hash), or the same collection date with the same results.
 */
export function findDuplicate(
  reports: readonly LabReport[],
  candidate: { sourceHash: string | null; date?: string; markers?: readonly LabMarker[] },
): DuplicateMatch | null {
  if (candidate.sourceHash) {
    const byHash = reports.find((r) => r.sourceHash === candidate.sourceHash);
    if (byHash) return { report: byHash, reason: "file" };
  }
  if (candidate.date && candidate.markers) {
    const byContent = reports.find(
      (r) => r.date === candidate.date && sameResults(r.markers, candidate.markers ?? []),
    );
    if (byContent) return { report: byContent, reason: "content" };
  }
  return null;
}
