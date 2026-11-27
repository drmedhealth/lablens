import { describe, expect, it } from "vitest";

import {
  cToF,
  cmToFeetInches,
  defaultMeasurementSystem,
  fToC,
  feetInchesToCm,
  formatHeight,
  formatTemperature,
  formatWeight,
  kgToLb,
  lbToKg,
  resolveMeasurementSystem,
} from "./measurements";

describe("measurement system default", () => {
  it.each([
    ["en-US", "imperial"],
    ["es-US", "imperial"],
    ["en-LR", "imperial"],
    ["my-MM", "imperial"],
    ["en-GB", "metric"],
    ["en-IN", "metric"],
    ["fr-FR", "metric"],
    ["en", "metric"],
    [undefined, "metric"],
    ["", "metric"],
  ])("%s -> %s", (locale, expected) => {
    expect(defaultMeasurementSystem(locale)).toBe(expected);
  });

  it("prefers a saved choice over the locale", () => {
    expect(resolveMeasurementSystem("metric", "en-US")).toBe("metric");
    expect(resolveMeasurementSystem("imperial", "de-DE")).toBe("imperial");
    expect(resolveMeasurementSystem(null, "en-US")).toBe("imperial");
  });
});

describe("exact conversions", () => {
  it("uses 1 lb = 0.45359237 kg and 1 in = 2.54 cm", () => {
    expect(lbToKg(1)).toBe(0.45359237);
    expect(lbToKg(150)).toBeCloseTo(68.0388555, 7);
    expect(kgToLb(lbToKg(187.3))).toBeCloseTo(187.3, 10);
    expect(feetInchesToCm(0, 1)).toBe(2.54);
    expect(feetInchesToCm(5, 10)).toBeCloseTo(177.8, 10);
  });

  it("splits heights into feet and inches with a carry", () => {
    expect(cmToFeetInches(177.8)).toEqual({ feet: 5, inches: 10 });
    expect(cmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 });
    // 71.9 in rounds to 72 in: 6 ft 0 in, never 5 ft 12 in.
    expect(cmToFeetInches(182.6)).toEqual({ feet: 6, inches: 0 });
  });

  it("converts temperature both ways", () => {
    expect(cToF(37)).toBeCloseTo(98.6, 10);
    expect(fToC(98.6)).toBeCloseTo(37, 10);
    expect(fToC(32)).toBe(0);
  });

  it("formats in the chosen system", () => {
    expect(formatHeight(177.8, "imperial")).toBe("5 ft 10 in");
    expect(formatHeight(177.8, "metric")).toBe("178 cm");
    expect(formatWeight(68.0388555, "imperial")).toBe("150 lb");
    expect(formatWeight(68.0388555, "metric")).toBe("68 kg");
    expect(formatTemperature(37, "imperial")).toBe("98.6 °F");
    expect(formatTemperature(37, "metric")).toBe("37 °C");
  });
});
