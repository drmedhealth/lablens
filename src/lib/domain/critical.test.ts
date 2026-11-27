import { describe, expect, it } from "vitest";

import { criticalFinding, findCriticalValues } from "./critical";
import { normaliseMarker } from "./normalize";
import type { ExtractedMarker, LabMarker } from "./schemas";
import { buildMarkdownSummary } from "./summary";

function marker(partial: Partial<ExtractedMarker> & { name: string }): LabMarker {
  return normaliseMarker(
    {
      value: null,
      valueText: String(partial.value ?? ""),
      unit: null,
      referenceLow: null,
      referenceHigh: null,
      referenceText: null,
      flag: null,
      panel: null,
      ...partial,
    },
    partial.name,
  );
}

describe("criticalFinding", () => {
  it.each([
    ["Potassium", 6.8, "mmol/L", "high"],
    ["K+", 2.5, "mEq/L", "low"],
    ["Sodium", 118, "mmol/L", "low"],
    ["Glucose", 520, "mg/dL", "high"],
    ["Glucose, fasting", 2.1, "mmol/L", "low"],
    ["Haemoglobin", 6.2, "g/dL", "low"],
    ["Hemoglobin", 62, "g/L", "low"],
    ["Platelet count", 12, "10^9/L", "low"],
    ["WBC", 45, "x10^3/µL", "high"],
  ])("flags %s %s %s as critically %s", (name, value, unit, direction) => {
    expect(criticalFinding(marker({ name, value, unit }))).toMatchObject({
      direction,
      source: "threshold",
    });
  });

  it.each([
    ["Potassium", 5.4, "mmol/L"],
    ["Glucose", 140, "mg/dL"],
    ["Hemoglobin", 11.5, "g/dL"],
  ])("does not flag %s %s %s", (name, value, unit) => {
    expect(criticalFinding(marker({ name, value, unit }))).toBeNull();
  });

  it("never compares a value against limits for a different unit", () => {
    // 120 mg/dL glucose would be "critical" if read as mmol/L.
    expect(criticalFinding(marker({ name: "Glucose", value: 120, unit: "mg/dL" }))).toBeNull();
    expect(criticalFinding(marker({ name: "Glucose", value: 30, unit: "weird" }))).toBeNull();
    expect(criticalFinding(marker({ name: "Glucose", value: 30, unit: null }))).toBeNull();
  });

  it("honours a critical flag printed by the lab", () => {
    expect(
      criticalFinding(marker({ name: "Troponin", value: 3, unit: "ng/L", flag: "critical_high" })),
    ).toMatchObject({ direction: "high", source: "lab" });
  });
});

describe("critical values in the pipeline", () => {
  it("rates a critical marker as severe even without a printed range", () => {
    const m = marker({ name: "Potassium", value: 7.1, unit: "mmol/L" });
    expect(m).toMatchObject({ status: "high", severity: "severe" });
  });

  it("rates a critical marker as severe when the deviation alone looks mild", () => {
    const m = marker({
      name: "Potassium",
      value: 6.3,
      unit: "mmol/L",
      referenceLow: 3.5,
      referenceHigh: 5.1,
    });
    expect(m.severity).toBe("severe");
  });

  it("appears in the Markdown export", () => {
    const markers = [marker({ name: "Potassium", value: 7.1, unit: "mmol/L" })];
    expect(findCriticalValues(markers)).toHaveLength(1);
    const md = buildMarkdownSummary(
      {
        id: "r",
        date: "2026-03-01",
        dateSource: "report",
        createdAt: "2026-03-01T00:00:00.000Z",
        labName: null,
        fileName: null,
        sourceHash: null,
        source: "upload",
        markers,
        insights: null,
      },
      null,
    );
    expect(md).toContain("prompt medical attention");
    expect(md).toContain("**Potassium**: 7.1 mmol/L (very high)");
  });
});
