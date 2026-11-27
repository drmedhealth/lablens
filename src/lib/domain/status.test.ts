import { describe, expect, it } from "vitest";

import {
  computeStatus,
  formatRange,
  maxSeverity,
  parseReferenceRange,
  rangeDeviation,
  resolveRange,
} from "./status";

const base = { referenceLow: null, referenceHigh: null, referenceText: null, flag: null } as const;

describe("parseReferenceRange", () => {
  it.each([
    ["7-56", { low: 7, high: 56 }],
    ["0.74 – 1.35", { low: 0.74, high: 1.35 }],
    ["3,5 to 5,1", { low: 3.5, high: 5.1 }],
    ["<200", { low: null, high: 200, highExclusive: true }],
    ["<= 200", { low: null, high: 200 }],
    ["Up to 5.0", { low: null, high: 5 }],
    ["less than 5", { low: null, high: 5, highExclusive: true }],
    ["> 40", { low: 40, high: null, lowExclusive: true }],
    [">60 mL/min/1.73m2", { low: 60, high: null, lowExclusive: true }],
    ["≥60", { low: 60, high: null }],
    ["150,000 - 450,000", { low: 150000, high: 450000 }],
    ["4,0-11,0", { low: 4, high: 11 }],
    ["0,500 - 1,200", { low: 0.5, high: 1.2 }],
    ["Negative", { low: null, high: null }],
  ])("parses %s", (text, expected) => {
    expect(parseReferenceRange(text)).toEqual(expected);
  });

  it("handles empty input", () => {
    expect(parseReferenceRange(null)).toEqual({ low: null, high: null });
  });
});

describe("resolveRange", () => {
  it("fills a bound the model left null from a two-sided printed range", () => {
    expect(resolveRange({ referenceLow: 7, referenceHigh: null, referenceText: "7-56" })).toEqual({
      low: 7,
      high: 56,
    });
  });

  it("does not invent a bound from a one-sided printed range", () => {
    expect(resolveRange({ referenceLow: 0, referenceHigh: null, referenceText: "<200" })).toEqual({
      low: 0,
      high: null,
    });
  });

  it("keeps strictness from the text when it agrees with the explicit bound", () => {
    expect(
      resolveRange({ referenceLow: null, referenceHigh: 5, referenceText: "<5" }),
    ).toMatchObject({ high: 5, highExclusive: true });
    expect(
      resolveRange({ referenceLow: null, referenceHigh: 6, referenceText: "<5" }).highExclusive,
    ).toBeUndefined();
  });
});

describe("boundaries", () => {
  it("treats printed two-sided bounds as inclusive", () => {
    expect(computeStatus({ ...base, value: 56, referenceText: "7-56" }).status).toBe("normal");
    expect(computeStatus({ ...base, value: 7, referenceLow: 7, referenceHigh: 56 }).status).toBe(
      "normal",
    );
  });

  it("treats strict one-sided bounds as exclusive", () => {
    expect(computeStatus({ ...base, value: 5, referenceText: "<5" })).toEqual({
      status: "high",
      severity: "mild",
    });
    expect(computeStatus({ ...base, value: 60, referenceText: ">60" })).toEqual({
      status: "low",
      severity: "mild",
    });
    expect(computeStatus({ ...base, value: 4.9, referenceText: "<5" }).status).toBe("normal");
  });

  it("treats inclusive one-sided bounds as inclusive", () => {
    expect(computeStatus({ ...base, value: 5, referenceText: "≤5" }).status).toBe("normal");
    expect(computeStatus({ ...base, value: 60, referenceText: ">= 60" }).status).toBe("normal");
  });

  it("rates missing ranges from the lab flag only", () => {
    expect(computeStatus({ ...base, value: 999, flag: null }).status).toBe("unknown");
    expect(computeStatus({ ...base, value: 999, flag: "high" }).status).toBe("high");
  });

  it("reads thousands separators instead of treating them as decimals", () => {
    expect(computeStatus({ ...base, value: 250000, referenceText: "150,000-450,000" }).status).toBe(
      "normal",
    );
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

describe("formatRange inclusivity", () => {
  it("shows inclusive one-sided ranges with ≤ / ≥", () => {
    expect(formatRange({ referenceLow: null, referenceHigh: 5, referenceText: "Up to 5" })).toBe(
      "≤ 5",
    );
    expect(formatRange({ referenceLow: 60, referenceHigh: null, referenceText: ">=60" })).toBe(
      "≥ 60",
    );
    expect(formatRange({ referenceLow: null, referenceHigh: 5, referenceText: "<5" })).toBe("< 5");
  });
});
