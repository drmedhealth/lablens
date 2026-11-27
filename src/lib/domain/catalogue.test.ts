import { describe, expect, it } from "vitest";

import { MARKER_CATALOGUE, findMarkerReference, normaliseName } from "./catalogue";

describe("findMarkerReference", () => {
  it.each([
    ["Alanine Aminotransferase (ALT)", "alt"],
    ["SGPT", "alt"],
    ["AST (SGOT)", "ast"],
    ["Cholesterol, LDL", "ldl"],
    ["LDL-C", "ldl"],
    ["HDL Cholesterol", "hdl"],
    ["Cholesterol, Total", "total_cholesterol"],
    ["eGFR", "egfr"],
    ["Haemoglobin", "hemoglobin"],
    ["Hemoglobin A1c", "hba1c"],
    ["Vitamin D, 25-Hydroxy", "vitamin_d"],
    ["Glucose, Fasting", "glucose"],
    ["Platelet Count", "platelets"],
  ])("recognises %s", (name, key) => {
    expect(findMarkerReference(name)?.key).toBe(key);
  });

  it("returns null for unknown markers", () => {
    expect(findMarkerReference("Made-up marker 42")).toBeNull();
  });

  it("has unique keys and no alias collisions", () => {
    const keys = MARKER_CATALOGUE.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    const seen = new Map<string, string>();
    for (const ref of MARKER_CATALOGUE) {
      for (const alias of ref.aliases) {
        const n = normaliseName(alias);
        expect(seen.get(n) ?? ref.key).toBe(ref.key);
        seen.set(n, ref.key);
      }
    }
  });
});
