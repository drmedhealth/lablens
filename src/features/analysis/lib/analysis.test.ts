import { describe, expect, it } from "vitest";

import type { LLMProvider } from "@/lib/ai/types";
import { buildDemoReports } from "@/lib/domain/demo";
import { abnormalMarkers } from "@/lib/domain/insights";

import { fitWithin, validateFile } from "./files";
import { extractReport, generateInsights, mergeMarkerInsights } from "./pipeline";
import { MIN_TEXT_LAYER_CHARS, planPdfStrategy } from "./prepare";
import { buildExtractionMessages, buildInsightsMessages } from "./prompts";

const markers = buildDemoReports()[0]!.markers;

describe("validateFile", () => {
  it("accepts PDFs and common images, inferring type from the extension", () => {
    expect(validateFile({ name: "r.pdf", type: "application/pdf", size: 10 })).toEqual({
      ok: true,
      kind: "pdf",
    });
    expect(validateFile({ name: "photo.JPG", type: "", size: 10 })).toEqual({
      ok: true,
      kind: "image",
    });
  });

  it("rejects empty, oversized, HEIC and unknown files with clear messages", () => {
    expect(validateFile({ name: "a.pdf", type: "application/pdf", size: 0 }).ok).toBe(false);
    expect(
      validateFile({ name: "a.pdf", type: "application/pdf", size: 25 * 1024 * 1024 }).ok,
    ).toBe(false);
    const heic = validateFile({ name: "a.heic", type: "image/heic", size: 10 });
    expect(heic.ok === false && heic.error).toMatch(/HEIC/);
    expect(validateFile({ name: "a.docx", type: "application/msword", size: 10 }).ok).toBe(false);
  });
});

describe("fitWithin", () => {
  it("scales down large images and keeps small ones", () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 });
  });
});

describe("planPdfStrategy", () => {
  const readable = MIN_TEXT_LAYER_CHARS;
  it("sends only redacted text when redaction is on and text is readable", () => {
    expect(planPdfStrategy({ redact: true, providerSupportsPdf: true, textLength: readable })).toBe(
      "text",
    );
  });
  it("sends the PDF when redaction is off and the provider reads PDFs", () => {
    expect(
      planPdfStrategy({ redact: false, providerSupportsPdf: true, textLength: readable }),
    ).toBe("pdf");
  });
  it("falls back to the PDF for scans when the provider supports it", () => {
    expect(planPdfStrategy({ redact: true, providerSupportsPdf: true, textLength: 0 })).toBe("pdf");
  });
  it("uses text, then rendered images, for providers without PDF support", () => {
    expect(
      planPdfStrategy({ redact: false, providerSupportsPdf: false, textLength: readable }),
    ).toBe("text");
    expect(planPdfStrategy({ redact: false, providerSupportsPdf: false, textLength: 10 })).toBe(
      "images",
    );
  });
});

describe("prompts", () => {
  it("wraps text input and passes attachments through", () => {
    expect(buildExtractionMessages({ kind: "text", text: "ALT 68" })[0]?.text).toContain(
      "<report>\nALT 68\n</report>",
    );
    const attachments = [
      { kind: "pdf" as const, mediaType: "application/pdf" as const, data: "x", name: "r.pdf" },
    ];
    expect(buildExtractionMessages({ kind: "attachments", attachments })[0]?.attachments).toBe(
      attachments,
    );
  });

  it("sends only structured marker data for explanations", () => {
    const text = buildInsightsMessages(markers)[0]?.text ?? "";
    expect(text).toContain("ALT: 68 U/L (reference 7 – 56) -> high");
    expect(text).not.toContain("sample-report");
  });
});

function fakeProvider(json: unknown, stream: string[] = []): LLMProvider {
  return {
    id: "anthropic",
    model: "claude-opus-5-5",
    capabilities: { pdf: true, images: true },
    generateJSON: async <T>() => json as T,
    streamText: async function* () {
      yield* stream;
    },
    testConnection: async () => {},
  };
}

describe("pipeline", () => {
  it("normalises extracted markers into a report", async () => {
    const provider = fakeProvider({
      reportDate: "2026-01-05",
      labName: "Lab",
      markers: [
        {
          name: "LDL Cholesterol",
          value: 162,
          valueText: "162",
          unit: "mg/dL",
          referenceLow: null,
          referenceHigh: 100,
          referenceText: "<100",
          flag: "high",
          panel: "Lipids",
        },
      ],
    });
    const report = await extractReport(provider, {
      fileName: "x.pdf",
      content: { kind: "text", text: "..." },
      redactedCount: 0,
      notices: [],
    });
    expect(report).toMatchObject({ date: "2026-01-05", source: "upload", fileName: "x.pdf" });
    expect(report.markers[0]).toMatchObject({ key: "ldl", organ: "heart", status: "high" });
  });

  it("fails clearly when no markers are found", async () => {
    const provider = fakeProvider({ reportDate: null, labName: null, markers: [] });
    await expect(
      extractReport(provider, {
        fileName: "x",
        content: { kind: "text", text: "" },
        redactedCount: 0,
        notices: [],
      }),
    ).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("merges AI explanations and falls back to the reference library for gaps", () => {
    const abnormal = abnormalMarkers(markers);
    const merged = mergeMarkerInsights(abnormal, [
      { name: "alt", whatItMeasures: "AI text", commonCauses: ["a"], lifestyleFactors: ["b"] },
    ]);
    expect(merged).toHaveLength(abnormal.length);
    expect(merged.find((m) => m.name === "ALT")?.whatItMeasures).toBe("AI text");
    expect(merged.find((m) => m.name === "LDL cholesterol")?.whatItMeasures).toMatch(/LDL carries/);
  });

  it("gives each non-Latin marker its own explanation", () => {
    const base = abnormalMarkers(markers)[0]!;
    const ru = [
      { ...base, id: "r1", key: null, name: "Гемоглобин", displayName: "Гемоглобин" },
      { ...base, id: "r2", key: null, name: "Глюкоза", displayName: "Глюкоза" },
    ];
    const merged = mergeMarkerInsights(ru, [
      { name: "Гемоглобин", whatItMeasures: "Hb", commonCauses: [], lifestyleFactors: [] },
      { name: "Глюкоза", whatItMeasures: "Glu", commonCauses: [], lifestyleFactors: [] },
    ]);
    expect(merged.map((m) => m.whatItMeasures)).toEqual(["Hb", "Glu"]);
  });

  it("streams the overview and records provider metadata", async () => {
    const drafts: string[] = [];
    const provider = fakeProvider({ markers: [], doctorQuestions: ["Q1?"] }, ["Your ", "results"]);
    const insights = await generateInsights(provider, markers, undefined, {
      onOverviewDelta: (text) => drafts.push(text),
    });
    expect(drafts).toEqual(["Your ", "Your results"]);
    expect(insights).toMatchObject({
      overview: "Your results",
      doctorQuestions: ["Q1?"],
      source: "ai",
      provider: "anthropic",
      model: "claude-opus-5-5",
    });
  });
});

describe("payloadLimitError", () => {
  const attachment = (bytes: number) => ({
    kind: "pdf" as const,
    mediaType: "application/pdf" as const,
    data: "A".repeat(bytes),
    name: "lab-report.pdf",
  });

  it("rejects payloads over the provider's request limit with a clear message", async () => {
    const { payloadLimitError } = await import("./files");
    const big = [attachment(22 * 1024 * 1024)];
    expect(payloadLimitError("gemini", "Google Gemini", big)).toMatch(
      /too large for Google Gemini.*22 MB.*19 MB/,
    );
    expect(payloadLimitError("anthropic", "Anthropic", big)).toBeNull();
    expect(payloadLimitError("ollama", "Ollama", big)).toBeNull();
    expect(payloadLimitError("gemini", "Google Gemini", [attachment(1000)])).toBeNull();
  });
});

describe("explanation language and profile context", () => {
  it("asks for the chosen language but keeps marker names untranslated", async () => {
    const { insightsSystem, overviewSystem } = await import("./prompts");
    expect(insightsSystem()).not.toMatch(/Write all of your output/);
    const es = insightsSystem({ language: "es" });
    expect(es).toMatch(/Write all of your output in Spanish/);
    expect(es).toMatch(/keep every "name" field exactly as given/);
    expect(overviewSystem({ language: "zh" })).toMatch(/Simplified Chinese/);
  });

  it("sends only an age band and sex, never the exact age", async () => {
    const { contextRules, ageBand } = await import("./prompts");
    expect(ageBand(47)).toBe("40-49");
    const rules = contextRules({ profile: { sex: "female", ageYears: 47 } });
    expect(rules).toMatch(/sex: female, age band: 40-49/);
    expect(rules).not.toMatch(/47/);
    expect(contextRules({ profile: { sex: null, ageYears: null } })).toBe("");
  });

  it("records the language on generated insights", async () => {
    const provider = fakeProvider({ markers: [], doctorQuestions: ["¿Q?"] }, ["Hola"]);
    const insights = await generateInsights(provider, markers, undefined, {}, { language: "es" });
    expect(insights.language).toBe("es");
  });
});

describe("multi-photo extraction prompt", () => {
  it("tells the model that several images are pages of one report", () => {
    const page = { kind: "image" as const, mediaType: "image/jpeg" as const, data: "x", name: "p" };
    const many = buildExtractionMessages({ kind: "attachments", attachments: [page, page, page] });
    expect(many[0]?.text).toMatch(/These 3 images are consecutive pages of ONE lab report/);
    expect(many[0]?.attachments).toHaveLength(3);
    const one = buildExtractionMessages({ kind: "attachments", attachments: [page] });
    expect(one[0]?.text).toBe("Extract all markers from this lab report.");
  });
});
