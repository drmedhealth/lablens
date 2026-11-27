import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { computeDelta, buildTrendSeries, normaliseUnit } from "./trends";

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

describe("normaliseUnit", () => {
  it("unifies micro-sign variants, case, spacing and equivalent spellings", () => {
    expect(normaliseUnit("µmol/L")).toBe(normaliseUnit("μmol/L"));
    expect(normaliseUnit("µmol/L")).toBe("umol/l");
    expect(normaliseUnit("10^3/µL")).toBe(normaliseUnit("10^9/L"));
    expect(normaliseUnit("K/uL")).toBe(normaliseUnit("x10^9/L"));
    expect(normaliseUnit("IU/L")).toBe(normaliseUnit("U/L"));
    expect(normaliseUnit(" mg / dL ")).toBe("mg/dl");
  });

  it("keeps genuinely different units apart", () => {
    expect(normaliseUnit("mg/dL")).not.toBe(normaliseUnit("mmol/L"));
  });
});

describe("buildTrendSeries across differently printed reports", () => {
  it("matches a marker across reports with different names and unit spellings", () => {
    const [latest, previous] = buildDemoReports();
    if (!latest || !previous) throw new Error("demo data missing");
    const wbcLatest = latest.markers.find((m) => m.key === "wbc");
    const wbcPrev = previous.markers.find((m) => m.key === "wbc");
    if (!wbcLatest || !wbcPrev) throw new Error("demo data has no WBC");
    const series = buildTrendSeries([
      { ...previous, markers: [{ ...wbcPrev, name: "White Blood Cells", unit: "10^3/µL" }] },
      { ...latest, markers: [{ ...wbcLatest, name: "WBC", unit: "x10^9/L" }] },
    ]);
    expect(series.find((s) => s.id === "wbc")?.points).toHaveLength(2);
  });
});

describe("markerIdentity", () => {
  it("keeps non-Latin unknown markers in separate series", async () => {
    const { markerIdentity } = await import("./trends");
    const a = markerIdentity({ key: null, name: "Гемоглобин", id: "1" });
    const b = markerIdentity({ key: null, name: "Глюкоза", id: "2" });
    const c = markerIdentity({ key: null, name: "血红蛋白", id: "3" });
    expect(new Set([a, b, c]).size).toBe(3);
    expect(a).toBe("name:гемоглобин");
  });

  it("prefers the catalogue key", async () => {
    const { markerIdentity } = await import("./trends");
    expect(markerIdentity({ key: "alt", name: "АЛТ", id: "1" })).toBe("alt");
  });
});

describe("hidden points and empty reasons", () => {
  it("counts points left off because of a different unit", async () => {
    const { trendsEmptyReason } = await import("./trends");
    const all = buildDemoReports();
    const oldest = all.at(-1)!;
    const changed = {
      ...oldest,
      markers: oldest.markers.map((m) => (m.key === "alt" ? { ...m, unit: "ukat/L" } : m)),
    };
    const result = buildTrendSeries([all[0]!, all[1]!, changed]);
    const alt = result.find((s) => s.id === "alt");
    expect(alt?.points).toHaveLength(2);
    expect(alt?.hiddenPoints).toBe(1);
    expect(alt?.hiddenUnits).toEqual(["ukat/L"]);

    expect(trendsEmptyReason(all.slice(0, 1), [])).toBe("too-few-reports");
    expect(trendsEmptyReason(all, [])).toBe("no-shared-markers");
    expect(trendsEmptyReason(all, result)).toBeNull();
  });
});
