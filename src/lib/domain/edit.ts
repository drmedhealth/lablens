import { normaliseMarker } from "./normalize";
import type { ExtractedMarker, LabFlag, LabMarker } from "./schemas";

/** Fields a user can correct by hand on an extracted marker. */
export interface MarkerEdit {
  valueText: string;
  unit: string;
  referenceLow: number | null;
  referenceHigh: number | null;
  flag: LabFlag | null;
}

/**
 * Reads a plain numeric result ("5.4", "5,4", "1,250", "-2"). Results with a
 * comparator or words ("<0.1", "Negative") are not numbers and return null.
 */
export function parseNumericValue(text: string): number | null {
  const compact = text.trim().replace(/\s+/g, "");
  if (!compact) return null;
  if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(compact)) return Number(compact.replace(/,/g, ""));
  if (/^-?\d+(?:[.,]\d+)?$/.test(compact)) return Number(compact.replace(",", "."));
  return null;
}

/** Parses an optional numeric form field; blank means "no bound". */
export function parseOptionalNumber(text: string): number | null | "invalid" {
  if (!text.trim()) return null;
  const value = parseNumericValue(text);
  return value == null ? "invalid" : value;
}

/** Printed-style range text for user-entered bounds. Bounds are inclusive. */
export function rangeTextFor(low: number | null, high: number | null): string | null {
  if (low != null && high != null) return `${low} - ${high}`;
  if (high != null) return `<= ${high}`;
  if (low != null) return `>= ${low}`;
  return null;
}

/**
 * Applies a user's correction to a marker, then recomputes its status and
 * severity exactly as for freshly extracted data. The marker keeps its id and
 * is marked as edited by the user.
 */
export function applyMarkerEdit(marker: LabMarker, edit: MarkerEdit): LabMarker {
  const valueText = edit.valueText.trim() || marker.valueText;
  const base: ExtractedMarker = {
    name: marker.name,
    panel: marker.panel,
    value: parseNumericValue(valueText),
    valueText,
    unit: edit.unit.trim() || null,
    referenceLow: edit.referenceLow,
    referenceHigh: edit.referenceHigh,
    referenceText: rangeTextFor(edit.referenceLow, edit.referenceHigh),
    flag: edit.flag,
  };
  return { ...normaliseMarker(base, marker.id), userEdited: true };
}
