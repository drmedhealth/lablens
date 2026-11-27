import { describe, expect, it } from "vitest";

import { normaliseMarker } from "./normalize";
import { classifyQualitative, computeStatus, qualitativeStatus } from "./status";

const base = {
  value: null,
  referenceLow: null,
  referenceHigh: null,
  referenceText: null,
  flag: null,
} as const;

describe("classifyQualitative", () => {
  it.each([
    ["Positive", "positive"],
    ["REACTIVE", "positive"],
    ["Detected", "positive"],
    ["Negative", "negative"],
    ["Non-reactive", "negative"],
    ["Non Reactive", "negative"],
    ["Not detected", "negative"],
    ["Absent", "negative"],
    ["5.4", null],
    ["Clear", null],
  ])("reads %s", (text, expected) => {
    expect(classifyQualitative(text)).toBe(expected);
  });
});

describe("qualitative status", () => {
  it("flags positive results and treats negative ones as normal", () => {
    expect(computeStatus({ ...base, valueText: "Reactive" })).toEqual({
      status: "abnormal",
      severity: "mild",
    });
    expect(computeStatus({ ...base, valueText: "Non-reactive" })).toEqual({
      status: "normal",
      severity: "none",
    });
    expect(computeStatus({ ...base, valueText: "Not Detected" }).status).toBe("normal");
  });

  it("respects a printed reference that expects a positive result", () => {
    expect(qualitativeStatus({ valueText: "Positive", referenceText: "Positive" })?.status).toBe(
      "normal",
    );
    expect(qualitativeStatus({ valueText: "Negative", referenceText: "Positive" })?.status).toBe(
      "abnormal",
    );
  });

  it("never flags a blood group as abnormal", () => {
    expect(computeStatus({ ...base, name: "Blood group", valueText: "B Positive" }).status).toBe(
      "unknown",
    );
    expect(computeStatus({ ...base, name: "Rh factor", valueText: "Positive" }).status).toBe(
      "unknown",
    );
  });

  it("lets a printed flag win over the qualitative reading", () => {
    expect(computeStatus({ ...base, valueText: "Positive", flag: "normal" }).status).toBe("normal");
  });

  it("applies when markers are normalised", () => {
    const marker = normaliseMarker(
      {
        name: "HBsAg",
        value: null,
        valueText: "Reactive",
        unit: null,
        referenceLow: null,
        referenceHigh: null,
        referenceText: "Non-reactive",
        flag: null,
        panel: null,
      },
      "m1",
    );
    expect(marker.status).toBe("abnormal");
  });
});
