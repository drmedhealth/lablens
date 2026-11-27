import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { findDuplicate, sameResults } from "./duplicates";

const [a, b] = buildDemoReports();
const saved = [{ ...a!, sourceHash: "abc" }, b!];

describe("findDuplicate", () => {
  it("matches the same file bytes first", () => {
    expect(findDuplicate(saved, { sourceHash: "abc" })).toMatchObject({
      reason: "file",
      report: { id: a!.id },
    });
    expect(findDuplicate(saved, { sourceHash: "zzz" })).toBeNull();
  });

  it("matches the same date with the same results", () => {
    const markers = [...b!.markers].reverse().map((m) => ({ ...m, id: `new-${m.id}` }));
    expect(findDuplicate(saved, { sourceHash: null, date: b!.date, markers })).toMatchObject({
      reason: "content",
      report: { id: b!.id },
    });
  });

  it("does not match a different date or changed values", () => {
    expect(
      findDuplicate(saved, { sourceHash: null, date: "2000-01-01", markers: b!.markers }),
    ).toBeNull();
    const changed = b!.markers.map((m, i) => (i === 0 ? { ...m, valueText: "999" } : m));
    expect(findDuplicate(saved, { sourceHash: null, date: b!.date, markers: changed })).toBeNull();
  });

  it("never treats two empty reports as the same results", () => {
    expect(sameResults([], [])).toBe(false);
  });
});
