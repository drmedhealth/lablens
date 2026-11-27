import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { hasProfile, typicalRangeFor, withTypicalRange } from "./typicalRanges";

const markers = buildDemoReports()[0]!.markers;
const hb = markers.find((m) => m.key === "hemoglobin")!;
const glucose = markers.find((m) => m.key === "glucose")!;
const noRange = <T extends typeof hb>(m: T): T => ({
  ...m,
  referenceLow: null,
  referenceHigh: null,
  referenceText: null,
  flag: null,
});

describe("typical adult ranges", () => {
  it("are used only when the user set a profile", () => {
    expect(hasProfile({ sex: null, ageYears: null })).toBe(false);
    expect(withTypicalRange(noRange(glucose), { sex: null, ageYears: null }).typicalRange).toBe(
      false,
    );
    expect(withTypicalRange(noRange(glucose), { sex: null, ageYears: 40 })).toMatchObject({
      typicalRange: true,
      referenceLow: 70,
      referenceHigh: 99,
    });
  });

  it("pick the sex-specific range, and skip it when sex is unknown", () => {
    expect(typicalRangeFor(hb, { sex: "female", ageYears: null })).toEqual({ low: 12, high: 15.5 });
    expect(typicalRangeFor(hb, { sex: "male", ageYears: null })).toEqual({ low: 13.5, high: 17.5 });
    expect(typicalRangeFor(hb, { sex: null, ageYears: 30 })).toBeNull();
  });

  it("convert to the marker's unit", () => {
    expect(
      typicalRangeFor(
        { key: "glucose", name: "Glucose", unit: "mmol/L" },
        { sex: null, ageYears: 30 },
      ),
    ).toEqual({ low: 3.89, high: 5.49 });
    expect(
      typicalRangeFor({ key: "alt", name: "ALT", unit: "ukat/L" }, { sex: null, ageYears: 30 }),
    ).toBeNull();
  });

  it("never replace a printed range, and recompute status only without a lab flag", () => {
    const profile = { sex: "female" as const, ageYears: 50 };
    expect(withTypicalRange(hb, profile).typicalRange).toBe(false);
    const low = { ...noRange(hb), value: 10, valueText: "10" };
    expect(withTypicalRange(low, profile)).toMatchObject({ typicalRange: true, status: "low" });
    const flagged = { ...low, flag: "normal" as const, status: "normal" as const };
    expect(withTypicalRange(flagged, profile).status).toBe("normal");
  });
});
