import { describe, expect, it } from "vitest";

import {
  computeStatus,
  formatRange,
  maxSeverity,
  parseReferenceRange,
  rangeDeviation,
} from "./status";

const base = { referenceLow: null, referenceHigh: null, referenceText: null, flag: null } as const;

describe("parseReferenceRange", () => {
  it.each([
    ["7-56", { low: 7, high: 56 }],
    ["0.74 – 1.35", { low: 0.74, high: 1.35 }],
    ["3,5 to 5,1", { low: 3.5, high: 5.1 }],
    ["<200", { low: null, high: 200 }],
    ["Up to 5.0", { low: null, high: 5 }],
    ["> 40", { low: 40, high: null }],
    ["≥60", { low: 60, high: null }],
    ["Negative", { low: null, high: null }],
  ])("parses %s", (text, expected) => {
    expect(parseReferenceRange(text)).toEqual(expected);
  });

  it("handles empty input", () => {
    expect(parseReferenceRange(null)).toEqual({ low: null, high: null });
  });
});

describe("computeStatus", () => {
  it("flags values above and below the range", () => {
    expect(computeStatus({ ...base, value: 68, referenceLow: 7, referenceHigh: 56 })).toEqual({
      status: "high",
      severity: "mild",
    });
    expect(
      computeStatus({ ...base, value: 12.9, referenceLow: 13.2, referenceHigh: 16.6 }).status,
    ).toBe("low");
  });

  it("treats values inside the range as normal", () => {
    expect(computeStatus({ ...base, value: 30, referenceLow: 7, referenceHigh: 56 })).toEqual({
      status: "normal",
      severity: "none",
    });
  });

  it("uses printed text when numeric bounds are missing", () => {
    expect(computeStatus({ ...base, value: 162, referenceText: "<100" })).toEqual({
      status: "high",
      severity: "moderate",
    });
  });

  it("falls back to the lab flag for non-numeric results", () => {
    expect(computeStatus({ ...base, value: null, flag: "abnormal" }).status).toBe("abnormal");
    expect(computeStatus({ ...base, value: null }).status).toBe("unknown");
  });

  it("escalates critical flags to severe", () => {
    expect(
      computeStatus({
        ...base,
        value: 2.9,
        referenceLow: 3.5,
        referenceHigh: 5.1,
        flag: "critical_low",
      }),
    ).toEqual({
      status: "low",
      severity: "severe",
    });
  });
});

describe("helpers", () => {
  it("computes deviation relative to the range width", () => {
    expect(rangeDeviation(150, { low: 50, high: 100 })).toBe(1);
    expect(rangeDeviation(75, { low: 50, high: 100 })).toBe(0);
  });

  it("picks the worst severity", () => {
    expect(maxSeverity(["mild", "severe", "none"])).toBe("severe");
    expect(maxSeverity([])).toBe("none");
  });

  it("formats ranges", () => {
    expect(formatRange({ referenceLow: 7, referenceHigh: 56, referenceText: null })).toBe("7 – 56");
    expect(formatRange({ referenceLow: null, referenceHigh: 200, referenceText: null })).toBe(
      "< 200",
    );
    expect(
      formatRange({ referenceLow: null, referenceHigh: null, referenceText: "Negative" }),
    ).toBe("Negative");
  });
});
