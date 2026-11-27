import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { applyMarkerEdit, parseNumericValue, parseOptionalNumber, rangeTextFor } from "./edit";

const alt = buildDemoReports()[0]!.markers.find((m) => m.key === "alt")!;

describe("parseNumericValue", () => {
  it.each([
    ["5.4", 5.4],
    ["5,4", 5.4],
    ["1,250", 1250],
    ["-2", -2],
    [" 12 ", 12],
    ["<0.1", null],
    ["Negative", null],
    ["", null],
  ])("reads %s", (input, expected) => {
    expect(parseNumericValue(input)).toBe(expected);
  });

  it("separates blank from invalid optional numbers", () => {
    expect(parseOptionalNumber("")).toBeNull();
    expect(parseOptionalNumber("abc")).toBe("invalid");
    expect(parseOptionalNumber("7")).toBe(7);
  });
});

describe("rangeTextFor", () => {
  it("formats inclusive bounds", () => {
    expect(rangeTextFor(7, 56)).toBe("7 - 56");
    expect(rangeTextFor(null, 200)).toBe("<= 200");
    expect(rangeTextFor(40, null)).toBe(">= 40");
    expect(rangeTextFor(null, null)).toBeNull();
  });
});

describe("applyMarkerEdit", () => {
  it("recomputes status from the corrected value and marks it edited", () => {
    const edited = applyMarkerEdit(alt, {
      valueText: "30",
      unit: "U/L",
      referenceLow: 7,
      referenceHigh: 56,
      flag: null,
    });
    expect(edited).toMatchObject({
      id: alt.id,
      key: "alt",
      value: 30,
      status: "normal",
      severity: "none",
      userEdited: true,
    });
  });

  it("recomputes status from a corrected range", () => {
    const edited = applyMarkerEdit(alt, {
      valueText: String(alt.value),
      unit: "U/L",
      referenceLow: 0,
      referenceHigh: 20,
      flag: null,
    });
    expect(edited.status).toBe("high");
    expect(edited.referenceText).toBe("0 - 20");
  });

  it("falls back to the flag for non-numeric results", () => {
    const edited = applyMarkerEdit(alt, {
      valueText: "Positive",
      unit: "",
      referenceLow: null,
      referenceHigh: null,
      flag: "abnormal",
    });
    expect(edited).toMatchObject({ value: null, unit: null, status: "abnormal" });
  });
});
