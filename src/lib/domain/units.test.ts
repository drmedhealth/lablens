import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { findMarkerReference } from "./catalogue";
import { buildTrendSeries } from "./trends";
import { convertToUnit, convertValue, toDisplayMarker, unitSide } from "./units";

describe("convertValue: conventional to SI (textbook values)", () => {
  it.each([
    ["glucose", "Glucose", 100, "mg/dL", 5.6, "mmol/L"],
    ["total_cholesterol", "Cholesterol", 200, "mg/dL", 5.17, "mmol/L"],
    ["ldl", "LDL", 130, "mg/dL", 3.36, "mmol/L"],
    ["hdl", "HDL", 40, "mg/dL", 1.03, "mmol/L"],
    ["triglycerides", "Triglycerides", 150, "mg/dL", 1.69, "mmol/L"],
    ["creatinine", "Creatinine", 1, "mg/dL", 88, "µmol/L"],
    ["bun", "BUN", 14, "mg/dL", 5, "mmol/L"],
    ["bun", "Urea", 30, "mg/dL", 5, "mmol/L"],
    ["hba1c", "HbA1c", 6.5, "%", 48, "mmol/mol"],
    ["vitamin_d", "Vitamin D", 30, "ng/mL", 75, "nmol/L"],
    ["hemoglobin", "Hemoglobin", 13.5, "g/dL", 135, "g/L"],
    ["uric_acid", "Uric acid", 6, "mg/dL", 357, "µmol/L"],
    ["calcium", "Calcium", 10, "mg/dL", 2.5, "mmol/L"],
    ["bilirubin", "Bilirubin", 1, "mg/dL", 17, "µmol/L"],
  ])("%s (%s) %d %s", (key, name, value, unit, expected, expectedUnit) => {
    expect(convertValue(key, name, value, unit, "si")).toEqual({
      value: expected,
      unit: expectedUnit,
    });
  });
});

describe("convertValue: SI to conventional", () => {
  it.each([
    ["glucose", 5.5, "mmol/L", 99, "mg/dL"],
    ["total_cholesterol", 5.2, "mmol/l", 201, "mg/dL"],
    ["creatinine", 88, "umol/L", 1, "mg/dL"],
    ["hba1c", 48, "mmol/mol", 6.5, "%"],
    ["vitamin_d", 75, "nmol/L", 30, "ng/mL"],
    ["hemoglobin", 135, "g/L", 13.5, "g/dL"],
  ])("%s %d %s", (key, value, unit, expected, expectedUnit) => {
    expect(convertValue(key, key, value, unit, "conventional")).toEqual({
      value: expected,
      unit: expectedUnit,
    });
  });

  it("returns null for unknown markers or units", () => {
    expect(convertValue("alt", "ALT", 40, "U/L", "si")).toBeNull();
    expect(convertValue("glucose", "Glucose", 5, "g/L", "si")).toBeNull();
    expect(convertValue(null, "x", 5, "mg/dL", "si")).toBeNull();
  });

  it("round-trips without drift", () => {
    const si = convertToUnit({ key: "glucose", name: "Glucose", unit: "mg/dL" }, 126, "mmol/L")!;
    const back = convertToUnit({ key: "glucose", name: "Glucose", unit: "mmol/L" }, si, "mg/dL")!;
    expect(back).toBeCloseTo(126, 8);
  });

  it("recognises the calcium marker", () => {
    expect(findMarkerReference("Calcium, Total")?.key).toBe("calcium");
    expect(unitSide("calcium", "mg/dL")).toBe("conventional");
  });
});

describe("toDisplayMarker", () => {
  const glucose = buildDemoReports()[0]!.markers.find((m) => m.key === "glucose")!;

  it("converts value, unit and range, keeping status", () => {
    const shown = toDisplayMarker(glucose, "si");
    expect(shown.unit).toBe("mmol/L");
    expect(shown.status).toBe(glucose.status);
    expect(shown.convertedFrom).toEqual({ valueText: glucose.valueText, unit: glucose.unit });
    expect(shown.referenceHigh).toBeCloseTo((glucose.referenceHigh ?? 0) * 0.0555, 1);
  });

  it("leaves markers alone when already in the system or 'as reported'", () => {
    expect(toDisplayMarker(glucose, "reported").convertedFrom).toBeNull();
    expect(toDisplayMarker(glucose, "conventional").convertedFrom).toBeNull();
  });
});

describe("buildTrendSeries with unit conversion", () => {
  it("merges SI and conventional points instead of hiding them", () => {
    const [latest, previous] = buildDemoReports();
    const prevGlucose = previous!.markers.find((m) => m.key === "glucose")!;
    const inSI = {
      ...previous!,
      markers: [
        {
          ...prevGlucose,
          value: Number((prevGlucose.value! * 0.0555).toFixed(2)),
          unit: "mmol/L",
        },
      ],
    };
    const latestGlucose = latest!.markers.find((m) => m.key === "glucose")!;
    const reports = [inSI, { ...latest!, markers: [latestGlucose] }];

    const asReported = buildTrendSeries(reports).find((s) => s.id === "glucose")!;
    expect(asReported.points).toHaveLength(2);
    expect(asReported.hiddenPoints).toBe(0);
    expect(asReported.unit).toBe("mg/dL");
    expect(asReported.points[0]!.value).toBeCloseTo(prevGlucose.value!, 0);

    const si = buildTrendSeries(reports, "si").find((s) => s.id === "glucose")!;
    expect(si.unit).toBe("mmol/L");
    expect(si.points[1]!.value).toBeCloseTo(latestGlucose.value! * 0.0555, 2);
  });
});
