import type { Profile, Sex } from "./settings";

/** The profile fields used for typical ranges. */
type ProfileBasics = Pick<Profile, "sex" | "ageYears">;
import type { LabMarker } from "./schemas";
import { computeStatus, resolveRange } from "./status";
import { convertToUnit } from "./units";

/**
 * Typical adult reference ranges, used ONLY when a lab prints no range and the
 * user has set an optional profile. They are approximate, vary between labs and
 * populations, and are always labelled "typical range, not from your lab".
 * Values are in the unit given; other units are converted when possible.
 */
interface TypicalRange {
  unit: string;
  low: number | null;
  high: number | null;
}

type RangeSpec = TypicalRange | Record<Sex, TypicalRange>;

const r = (unit: string, low: number | null, high: number | null): TypicalRange => ({
  unit,
  low,
  high,
});

export const TYPICAL_ADULT_RANGES: Readonly<Record<string, RangeSpec>> = {
  hemoglobin: { female: r("g/dL", 12, 15.5), male: r("g/dL", 13.5, 17.5) },
  hematocrit: { female: r("%", 36, 46), male: r("%", 41, 53) },
  rbc: { female: r("10^12/L", 4, 5.2), male: r("10^12/L", 4.5, 5.9) },
  wbc: r("10^9/L", 4, 11),
  platelets: r("10^9/L", 150, 400),
  mcv: r("fL", 80, 100),
  glucose: r("mg/dL", 70, 99),
  hba1c: r("%", 4, 5.6),
  total_cholesterol: r("mg/dL", null, 200),
  ldl: r("mg/dL", null, 100),
  hdl: { female: r("mg/dL", 50, null), male: r("mg/dL", 40, null) },
  triglycerides: r("mg/dL", null, 150),
  creatinine: { female: r("mg/dL", 0.59, 1.04), male: r("mg/dL", 0.74, 1.35) },
  bun: r("mg/dL", 7, 20),
  egfr: r("mL/min/1.73m2", 60, null),
  sodium: r("mmol/L", 135, 145),
  potassium: r("mmol/L", 3.5, 5),
  calcium: r("mg/dL", 8.6, 10.3),
  alt: r("U/L", 7, 56),
  ast: r("U/L", 10, 40),
  alp: r("U/L", 44, 147),
  ggt: { female: r("U/L", 5, 36), male: r("U/L", 8, 61) },
  bilirubin: r("mg/dL", 0.1, 1.2),
  albumin: r("g/dL", 3.5, 5),
  tsh: r("mIU/L", 0.4, 4),
  free_t4: r("ng/dL", 0.8, 1.8),
  ferritin: { female: r("ng/mL", 15, 150), male: r("ng/mL", 30, 400) },
  b12: r("pg/mL", 200, 900),
  vitamin_d: r("ng/mL", 30, 100),
  uric_acid: { female: r("mg/dL", 2.4, 6), male: r("mg/dL", 3.4, 7) },
};

function isSexSpecific(spec: RangeSpec): spec is Record<Sex, TypicalRange> {
  return "female" in spec;
}

/** True once the user has shared at least one profile field. */
export function hasProfile(profile: ProfileBasics | null | undefined): profile is ProfileBasics {
  return Boolean(profile && (profile.sex || profile.ageYears != null));
}

/**
 * The typical adult range for a marker in the marker's own unit, or null when
 * there is none, it needs a sex the profile doesn't give, or the unit can't be
 * matched.
 */
export function typicalRangeFor(
  marker: Pick<LabMarker, "key" | "name" | "unit">,
  profile: ProfileBasics,
): { low: number | null; high: number | null } | null {
  const spec = marker.key ? TYPICAL_ADULT_RANGES[marker.key] : undefined;
  if (!spec) return null;
  let range: TypicalRange;
  if (isSexSpecific(spec)) {
    if (!profile.sex) return null;
    range = spec[profile.sex];
  } else {
    range = spec;
  }
  // Convert the table's unit into the marker's unit (identity when they match).
  const source = { key: marker.key, name: marker.name, unit: range.unit };
  const convert = (bound: number | null) =>
    bound == null ? null : convertToUnit(source, bound, marker.unit);
  const low = convert(range.low);
  const high = convert(range.high);
  if ((range.low != null && low == null) || (range.high != null && high == null)) return null;
  const round = (v: number | null) => (v == null ? null : Number(v.toPrecision(3)));
  return { low: round(low), high: round(high) };
}

export interface TypicalRangeMarker extends LabMarker {
  /** True when the range shown is a typical adult range, not one printed by the lab. */
  typicalRange: boolean;
}

/**
 * Fills a missing printed range with a typical adult range when the user has
 * set a profile. Status is recomputed from it only when the lab printed no
 * flag. Never applied when the lab printed any range.
 */
export function withTypicalRange(
  marker: LabMarker,
  profile: ProfileBasics | null | undefined,
): TypicalRangeMarker {
  if (!hasProfile(profile) || marker.value == null) return { ...marker, typicalRange: false };
  const printed = resolveRange(marker);
  if (printed.low != null || printed.high != null) return { ...marker, typicalRange: false };
  const typical = typicalRangeFor(marker, profile);
  if (!typical) return { ...marker, typicalRange: false };
  const next = {
    ...marker,
    referenceLow: typical.low,
    referenceHigh: typical.high,
    referenceText: null,
  };
  const status =
    marker.flag == null
      ? computeStatus(next)
      : { status: marker.status, severity: marker.severity };
  return { ...next, ...status, typicalRange: true };
}
