import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { computeDelta, buildTrendSeries } from "./trends";

describe("computeDelta", () => {
  const range = { low: 7, high: 56 };

  it("detects worsening when moving further out of range", () => {
    expect(computeDelta(52, 68, range)).toMatchObject({ direction: "up", assessment: "worsening" });
  });

  it("detects improvement when moving back toward range", () => {
    expect(computeDelta(80, 60, range)).toMatchObject({
      direction: "down",
      assessment: "improving",
    });
  });

  it("treats tiny changes as flat and stable", () => {
    expect(computeDelta(100, 101, range)).toMatchObject({
      direction: "flat",
      assessment: "stable",
    });
  });

  it("handles a zero baseline", () => {
    expect(computeDelta(0, 5, range).percent).toBeNull();
  });
});

describe("buildTrendSeries", () => {
  const reports = buildDemoReports();
  const series = buildTrendSeries(reports);

  it("creates one series per repeated numeric marker, oldest point first", () => {
    const alt = series.find((s) => s.id === "alt");
    expect(alt?.points.map((p) => p.value)).toEqual([41, 52, 68]);
    expect(alt?.delta.assessment).toBe("worsening");
  });

  it("lists out-of-range series first", () => {
    const firstNormal = series.findIndex((s) => s.latestStatus === "normal");
    const lastAbnormal = series.map((s) => s.latestStatus !== "normal").lastIndexOf(true);
    expect(lastAbnormal).toBeLessThan(firstNormal);
  });

  it("skips points recorded in a different unit", () => {
    const [latest, previous] = reports;
    const changed = {
      ...previous!,
      markers: previous!.markers.map((m) => (m.key === "alt" ? { ...m, unit: "µkat/L" } : m)),
    };
    const result = buildTrendSeries([latest!, changed]);
    expect(result.find((s) => s.id === "alt")).toBeUndefined();
  });

  it("returns nothing for a single report", () => {
    expect(buildTrendSeries(reports.slice(0, 1))).toEqual([]);
  });
});
