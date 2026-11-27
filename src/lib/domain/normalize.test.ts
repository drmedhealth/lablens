import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import {
  coerceReportDate,
  normaliseExtraction,
  parseReportDate,
  resolveReportDate,
} from "./normalize";
import { LabReportSchema, type Extraction } from "./schemas";

const extraction: Extraction = {
  reportDate: "2026-03-01",
  labName: "  Test Lab ",
  markers: [
    {
      name: "ALT",
      value: 80,
      valueText: "80",
      unit: "U/L",
      referenceLow: null,
      referenceHigh: null,
      referenceText: "7-56",
      flag: "high",
      panel: null,
    },
    {
      name: "  ",
      value: 1,
      valueText: "1",
      unit: null,
      referenceLow: null,
      referenceHigh: null,
      referenceText: null,
      flag: null,
      panel: null,
    },
  ],
};

describe("normaliseExtraction", () => {
  it("produces a valid LabReport with catalogue metadata", () => {
    let i = 0;
    const report = normaliseExtraction(extraction, {
      source: "upload",
      fileName: "a.pdf",
      now: new Date(2026, 2, 2),
      createId: () => `id-${i++}`,
    });
    expect(LabReportSchema.parse(report)).toEqual(report);
    expect(report.labName).toBe("Test Lab");
    expect(report.markers).toHaveLength(1);
    expect(report.markers[0]).toMatchObject({
      key: "alt",
      organ: "liver",
      status: "high",
      referenceLow: 7,
      referenceHigh: 56,
    });
  });
});

describe("coerceReportDate", () => {
  const fallback = new Date(2026, 0, 15);
  it("keeps ISO dates and parses other formats", () => {
    expect(coerceReportDate("2025-12-01", fallback)).toBe("2025-12-01");
    expect(coerceReportDate("March 3, 2026", fallback)).toBe("2026-03-03");
  });
  it("falls back for missing or invalid dates", () => {
    expect(coerceReportDate(null, fallback)).toBe("2026-01-15");
    expect(coerceReportDate("not a date", fallback)).toBe("2026-01-15");
  });
  it("rejects impossible calendar dates", () => {
    expect(coerceReportDate("2025-02-30", fallback)).toBe("2026-01-15");
    expect(coerceReportDate("2025-13-01", fallback)).toBe("2026-01-15");
    expect(coerceReportDate("2024-02-29", fallback)).toBe("2024-02-29");
  });
  it("keeps the printed day for timestamps, whatever the local timezone", () => {
    // new Date("...Z") would shift this to 2025-12-01 west of UTC.
    expect(coerceReportDate("2025-12-02T00:30:00Z", fallback)).toBe("2025-12-02");
    expect(coerceReportDate("2025-12-02 23:59", fallback)).toBe("2025-12-02");
  });
  it("does not guess ambiguous numeric dates", () => {
    // 03/04/2025 is 4 March in the US and 3 April almost everywhere else.
    expect(coerceReportDate("03/04/2025", fallback)).toBe("2026-01-15");
  });
});

describe("buildDemoReports", () => {
  it("builds three dated, valid reports newest first with reference insights", () => {
    const reports = buildDemoReports();
    expect(reports.map((r) => r.date)).toEqual(["2026-10-14", "2026-04-10", "2025-10-02"]);
    for (const report of reports) {
      expect(LabReportSchema.safeParse(report).success).toBe(true);
      expect(report.insights?.source).toBe("reference");
    }
    expect(buildDemoReports()[0]?.id).toBe(reports[0]?.id);
  });
});

describe("resolveReportDate", () => {
  const today = new Date(2026, 5, 9);

  it("marks printed, unambiguous dates as from the report", () => {
    expect(resolveReportDate("2024-03-05", today)).toEqual({
      date: "2024-03-05",
      source: "report",
    });
    expect(resolveReportDate("25/03/2024", today)).toEqual({
      date: "2024-03-25",
      source: "report",
    });
    expect(resolveReportDate("03/25/2024", today)).toEqual({
      date: "2024-03-25",
      source: "report",
    });
  });

  it("flags missing or ambiguous dates as estimated (today)", () => {
    expect(resolveReportDate(null, today)).toEqual({ date: "2026-06-09", source: "estimated" });
    expect(resolveReportDate("03/05/2024", today)).toEqual({
      date: "2026-06-09",
      source: "estimated",
    });
    expect(resolveReportDate("2024-02-30", today).source).toBe("estimated");
    expect(parseReportDate("not a date")).toBeNull();
  });

  it("records the date source on normalised reports", () => {
    const report = normaliseExtraction(
      { ...extraction, reportDate: null },
      { source: "upload", fileName: null, now: today },
    );
    expect(report).toMatchObject({ date: "2026-06-09", dateSource: "estimated" });
  });
});
