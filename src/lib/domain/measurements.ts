import { z } from "zod";

/**
 * Body-measurement units (height, weight, temperature), separate from the lab
 * SI ↔ conventional toggle. Values are always stored in metric; conversions use
 * the exact international definitions.
 */
export const MEASUREMENT_SYSTEMS = ["imperial", "metric"] as const;
export const MeasurementSystemSchema = z.enum(MEASUREMENT_SYSTEMS);
export type MeasurementSystem = z.infer<typeof MeasurementSystemSchema>;

/** Exact: 1 lb = 0.45359237 kg (international avoirdupois pound). */
export const KG_PER_LB = 0.45359237;
/** Exact: 1 in = 2.54 cm. */
export const CM_PER_IN = 2.54;
export const IN_PER_FT = 12;

/** Regions whose everyday units are US customary. */
const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);

function regionOf(locale: string): string | null {
  try {
    const region = new Intl.Locale(locale).maximize().region;
    if (region) return region.toUpperCase();
  } catch {
    /* fall through to a simple parse */
  }
  const match = /[-_]([A-Za-z]{2})(?:[-_]|$)/.exec(locale);
  return match?.[1]?.toUpperCase() ?? null;
}

/**
 * Default when the user hasn't chosen: Imperial for locales in the US, Liberia
 * or Myanmar (e.g. "en-US"), otherwise Metric. A bare language without a region
 * (e.g. "en") is not assumed to be American.
 */
export function defaultMeasurementSystem(locale: string | null | undefined): MeasurementSystem {
  if (!locale) return "metric";
  // Only an explicit region counts; maximize() would turn "en" into "en-Latn-US".
  if (!/[-_][A-Za-z]{2}(?:[-_]|$)/.test(locale)) return "metric";
  const region = regionOf(locale);
  return region && IMPERIAL_REGIONS.has(region) ? "imperial" : "metric";
}

/** The saved preference, or the locale default when nothing was saved. */
export function resolveMeasurementSystem(
  saved: MeasurementSystem | null | undefined,
  locale: string | null | undefined,
): MeasurementSystem {
  return saved ?? defaultMeasurementSystem(locale);
}

export function browserLocale(): string | undefined {
  return typeof navigator === "undefined" ? undefined : navigator.language;
}

export const lbToKg = (lb: number): number => lb * KG_PER_LB;
export const kgToLb = (kg: number): number => kg / KG_PER_LB;
export const inToCm = (inches: number): number => inches * CM_PER_IN;
export const cmToIn = (cm: number): number => cm / CM_PER_IN;
export const fToC = (f: number): number => ((f - 32) * 5) / 9;
export const cToF = (c: number): number => (c * 9) / 5 + 32;

export function feetInchesToCm(feet: number, inches: number): number {
  return inToCm(feet * IN_PER_FT + inches);
}

/** Splits a height into whole feet and inches rounded to `decimals`, carrying 12 in to 1 ft. */
export function cmToFeetInches(cm: number, decimals = 0): { feet: number; inches: number } {
  const factor = 10 ** decimals;
  const totalInches = Math.round(cmToIn(cm) * factor) / factor;
  let feet = Math.floor(totalInches / IN_PER_FT);
  let inches = Math.round((totalInches - feet * IN_PER_FT) * factor) / factor;
  if (inches >= IN_PER_FT) {
    feet += 1;
    inches -= IN_PER_FT;
  }
  return { feet, inches };
}

const round = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export function formatHeight(cm: number, system: MeasurementSystem): string {
  if (system === "metric") return `${round(cm, 0)} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet} ft ${inches} in`;
}

export function formatWeight(kg: number, system: MeasurementSystem): string {
  return system === "metric" ? `${round(kg, 1)} kg` : `${round(kgToLb(kg), 1)} lb`;
}

export function formatTemperature(celsius: number, system: MeasurementSystem): string {
  return system === "metric" ? `${round(celsius, 1)} °C` : `${round(cToF(celsius), 1)} °F`;
}

/** Plausible adult bounds for profile entries, in metric. */
export const HEIGHT_CM_RANGE = { min: 100, max: 250 } as const;
export const WEIGHT_KG_RANGE = { min: 25, max: 350 } as const;
