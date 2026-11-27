import { describe, expect, it } from "vitest";

import { buildDemoReports } from "./demo";
import { buildMarkdownSummary, escapeMarkdownText } from "./summary";

describe("buildMarkdownSummary", () => {
  it("neutralises HTML coming from model output or the uploaded file", () => {
    const [report] = buildDemoReports();
    if (!report?.insights) throw new Error("demo data missing");
    const md = buildMarkdownSummary(
      { ...report, labName: "<img src=x onerror=alert(1)>" },
      {
        ...report.insights,
        overview: "Hello <script>alert(1)</script>",
        doctorQuestions: ["<a href='javascript:alert(1)'>x</a>"],
      },
    );
    expect(md).not.toMatch(/<script|<img|<a /i);
    expect(md).toContain("&lt;script&gt;");
    expect(md).toContain("Educational only, not a diagnosis.");
  });

  it("escapes ampersands and angle brackets", () => {
    expect(escapeMarkdownText("a < b & c > d")).toBe("a &lt; b &amp; c &gt; d");
  });
});
