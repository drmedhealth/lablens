import type { UnitSystem } from "./settings";
import type { LabMarker } from "./schemas";
import { resolveRange } from "./status";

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

/**
 * Conversions between conventional (US) and SI units for common markers.
 *
 * Factors follow standard clinical references (e.g. the AMA Manual of Style SI
 * conversion table and the IFCC-NGSP HbA1c master equation):
 *   SI value = conventional value × factor
 */
export interface UnitConversion {
  key: string;
  /** Display unit in each system. */
  si: string;
  conventional: string;
  /** Unit spellings accepted for each system, compared via normaliseUnit. */
  siUnits: readonly string[];
  conventionalUnits: readonly string[];
  toSI: (conventional: number) => number;
  fromSI: (si: number) => number;
  /** Decimal places used when displaying converted values. */
  decimals: { si: number; conventional: number };
}

function linear(
  key: string,
  conventional: string,
  si: string,
  factor: number,
  decimals: { si: number; conventional: number },
  extra: { siUnits?: string[]; conventionalUnits?: string[] } = {},
): UnitConversion {
  return {
    key,
    si,
    conventional,
    siUnits: [si, ...(extra.siUnits ?? [])],
    conventionalUnits: [conventional, ...(extra.conventionalUnits ?? [])],
    toSI: (v) => v * factor,
    fromSI: (v) => v / factor,
    decimals,
  };
}

const CHOLESTEROL_FACTOR = 0.02586;

export const UNIT_CONVERSIONS: Readonly<Record<string, UnitConversion>> = {
  glucose: linear("glucose", "mg/dL", "mmol/L", 0.0555, { si: 1, conventional: 0 }),
  total_cholesterol: linear("total_cholesterol", "mg/dL", "mmol/L", CHOLESTEROL_FACTOR, {
    si: 2,
    conventional: 0,
  }),
  ldl: linear("ldl", "mg/dL", "mmol/L", CHOLESTEROL_FACTOR, { si: 2, conventional: 0 }),
  hdl: linear("hdl", "mg/dL", "mmol/L", CHOLESTEROL_FACTOR, { si: 2, conventional: 0 }),
  triglycerides: linear("triglycerides", "mg/dL", "mmol/L", 0.01129, { si: 2, conventional: 0 }),
  creatinine: linear("creatinine", "mg/dL", "µmol/L", 88.42, { si: 0, conventional: 2 }),
  // BUN (mg/dL of urea nitrogen) to urea (mmol/L). Urea printed in mg/dL is handled below.
  bun: linear("bun", "mg/dL", "mmol/L", 0.357, { si: 1, conventional: 0 }),
  hba1c: {
    key: "hba1c",
    si: "mmol/mol",
    conventional: "%",
    siUnits: ["mmol/mol"],
    conventionalUnits: ["%"],
    // IFCC (mmol/mol) = (NGSP % − 2.15) × 10.929
    toSI: (v) => (v - 2.15) * 10.929,
    fromSI: (v) => v / 10.929 + 2.15,
    decimals: { si: 0, conventional: 1 },
  },
  vitamin_d: linear(
    "vitamin_d",
    "ng/mL",
    "nmol/L",
    2.496,
    { si: 0, conventional: 1 },
    {
      conventionalUnits: ["µg/L"],
    },
  ),
  hemoglobin: linear("hemoglobin", "g/dL", "g/L", 10, { si: 0, conventional: 1 }),
  uric_acid: linear("uric_acid", "mg/dL", "µmol/L", 59.48, { si: 0, conventional: 1 }),
  calcium: linear("calcium", "mg/dL", "mmol/L", 0.2495, { si: 2, conventional: 1 }),
  bilirubin: linear("bilirubin", "mg/dL", "µmol/L", 17.1, { si: 0, conventional: 1 }),
};

/** Urea itself in mg/dL (not urea nitrogen) converts with a different factor. */
const UREA_MG_DL_TO_MMOL_L = 0.1665;

function isUreaNotNitrogen(name: string): boolean {
  return /urea/i.test(name) && !/nitrogen|\bbun\b/i.test(name);
}

type Side = "si" | "conventional";

function sideOf(conversion: UnitConversion, unit: string | null): Side | null {
  const u = normaliseUnit(unit);
  if (!u) return null;
  if (conversion.siUnits.some((s) => normaliseUnit(s) === u)) return "si";
  if (conversion.conventionalUnits.some((s) => normaliseUnit(s) === u)) return "conventional";
  return null;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** The marker's value expressed in SI, or null when its unit isn't recognised. */
function toSIValue(
  conversion: UnitConversion,
  name: string,
  value: number,
  unit: string | null,
): number | null {
  const side = sideOf(conversion, unit);
  if (side === "si") return value;
  if (side !== "conventional") return null;
  if (conversion.key === "bun" && isUreaNotNitrogen(name)) return value * UREA_MG_DL_TO_MMOL_L;
  return conversion.toSI(value);
}

export interface ConvertedValue {
  value: number;
  unit: string;
}

/**
 * Converts a value of a catalogue marker into a unit system. Returns null when
 * the marker or unit has no known conversion.
 */
export function convertValue(
  key: string | null,
  name: string,
  value: number,
  unit: string | null,
  target: Side,
): ConvertedValue | null {
  const conversion = key ? UNIT_CONVERSIONS[key] : undefined;
  if (!conversion) return null;
  const si = toSIValue(conversion, name, value, unit);
  if (si == null) return null;
  const raw = target === "si" ? si : conversion.fromSI(si);
  return {
    value: roundTo(raw, conversion.decimals[target]),
    unit: target === "si" ? conversion.si : conversion.conventional,
  };
}

/** Which system a marker's unit belongs to, or null when unknown or not convertible. */
export function unitSide(key: string | null, unit: string | null): Side | null {
  const conversion = key ? UNIT_CONVERSIONS[key] : undefined;
  return conversion ? sideOf(conversion, unit) : null;
}

/**
 * Converts a value into a specific unit (the same marker, possibly printed in
 * the other system). Used to merge trend points from labs that use different
 * units. Returns the value unchanged when the units already match.
 */
export function convertToUnit(
  marker: Pick<LabMarker, "key" | "name" | "unit">,
  value: number,
  targetUnit: string | null,
): number | null {
  if (normaliseUnit(marker.unit) === normaliseUnit(targetUnit)) return value;
  const conversion = marker.key ? UNIT_CONVERSIONS[marker.key] : undefined;
  if (!conversion) return null;
  const targetSide = sideOf(conversion, targetUnit);
  if (!targetSide) return null;
  // Full precision for charting; display rounding happens elsewhere.
  const si = toSIValue(conversion, marker.name, value, marker.unit);
  if (si == null) return null;
  return targetSide === "si" ? si : conversion.fromSI(si);
}

/** A marker as displayed in the chosen unit system, plus what it was converted from. */
export type DisplayMarker<T extends LabMarker = LabMarker> = T & {
  convertedFrom: { valueText: string; unit: string | null } | null;
};

/**
 * Returns the marker converted for display. Status and severity are kept from
 * the original values (conversion doesn't change whether a value is in range).
 */
export function toDisplayMarker<T extends LabMarker>(
  marker: T,
  system: UnitSystem,
): DisplayMarker<T> {
  if (system === "reported" || marker.value == null) return { ...marker, convertedFrom: null };
  const side = unitSide(marker.key, marker.unit);
  if (!side || side === system) return { ...marker, convertedFrom: null };
  const value = convertValue(marker.key, marker.name, marker.value, marker.unit, system);
  if (!value) return { ...marker, convertedFrom: null };
  const range = resolveRange(marker);
  const bound = (b: number | null) =>
    b == null
      ? null
      : (convertValue(marker.key, marker.name, b, marker.unit, system)?.value ?? null);
  return {
    ...marker,
    value: value.value,
    valueText: String(value.value),
    unit: value.unit,
    referenceLow: bound(range.low),
    referenceHigh: bound(range.high),
    referenceText: null,
    convertedFrom: { valueText: marker.valueText, unit: marker.unit },
  };
}
