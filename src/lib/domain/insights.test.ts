import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { abnormalMarkers, buildDoctorQuestions, buildReferenceInsights } from "./insights";
import { computeOrganActivity } from "./organs";
import { buildMarkdownSummary, DISCLAIMER } from "./summary";

const [latest] = buildDemoReports();
const markers = latest!.markers;

describe("reference insights", () => {
  it("orders abnormal markers by severity", () => {
    const abnormal = abnormalMarkers(markers);
    expect(abnormal.length).toBeGreaterThan(0);
    expect(abnormal.every((m) => m.status !== "normal")).toBe(true);
    expect(abnormal[0]?.severity).not.toBe("mild");
  });

  it("explains every abnormal marker using direction-specific causes", () => {
    const insights = buildReferenceInsights(markers);
    expect(insights.markers).toHaveLength(abnormalMarkers(markers).length);
    const hdl = insights.markers.find((m) => m.name === "HDL cholesterol");
    expect(hdl?.commonCauses).toContain("Low physical activity");
    expect(insights.source).toBe("reference");
  });

  it("generates organ-specific doctor questions", () => {
    const questions = buildDoctorQuestions(markers);
    expect(questions.some((q) => q.includes("ALT"))).toBe(true);
    expect(questions.some((q) => q.includes("cardiovascular"))).toBe(true);
  });

  it("handles an all-normal report", () => {
    const normal = markers.filter((m) => m.status === "normal");
    const insights = buildReferenceInsights(normal);
    expect(insights.markers).toEqual([]);
    expect(insights.overview).toMatch(/within their reference ranges/);
  });
});

describe("computeOrganActivity", () => {
  it("lights up organs with abnormal markers", () => {
    const activity = computeOrganActivity(markers);
    expect(activity.liver.severity).not.toBe("none");
    expect(activity.liver.direction).toBe("high");
    expect(activity.thyroid.severity).toBe("none");
    expect(activity.thyroid.intensity).toBe(0);
    expect(activity.heart.direction).toBe("mixed");
  });
});

describe("buildMarkdownSummary", () => {
  it("includes results, explanations, questions and the disclaimer", () => {
    const md = buildMarkdownSummary(latest!, latest!.insights);
    expect(md).toContain("# Lab report summary: 2026-10-14");
    expect(md).toContain(DISCLAIMER);
    expect(md).toContain("| ALT | 68 U/L | 7 – 56 U/L | High |");
    expect(md).toContain("## Questions to ask your doctor");
    expect(md).toContain("offline reference library");
  });

  it("escapes table pipes", () => {
    const report = { ...latest!, markers: [{ ...markers[0]!, displayName: "A|B" }] };
    expect(buildMarkdownSummary(report, null)).toContain(String.raw`A\|B`);
  });
});
