import { ProviderError } from "@/lib/ai/errors";
import type { LLMProvider } from "@/lib/ai/types";
import { normaliseName } from "@/lib/domain/catalogue";
import { abnormalMarkers, buildReferenceInsights, referenceInsight } from "@/lib/domain/insights";
import { normaliseExtraction } from "@/lib/domain/normalize";
import {
  ExtractionSchema,
  InsightsResponseSchema,
  type LabMarker,
  type LabReport,
  type MarkerInsight,
  type ReportInsights,
} from "@/lib/domain/schemas";

import type { PreparedUpload } from "./prepare";
import {
  EXTRACTION_SYSTEM,
  buildExtractionMessages,
  buildInsightsMessages,
  buildOverviewMessages,
  insightsSystem,
  overviewSystem,
  type InsightContext,
} from "./prompts";

export async function extractReport(
  provider: LLMProvider,
  upload: PreparedUpload,
  signal?: AbortSignal,
): Promise<LabReport> {
  const extraction = await provider.generateJSON({
    schema: ExtractionSchema,
    schemaName: "lab_report_extraction",
    system: EXTRACTION_SYSTEM,
    messages: buildExtractionMessages(upload.content),
    signal,
  });
  const report = normaliseExtraction(extraction, { source: "upload", fileName: upload.fileName });
  if (report.markers.length === 0) {
    throw new ProviderError({
      kind: "invalid_response",
      provider: provider.id,
      message: "No lab markers were found in this file.",
      hint: "Make sure the photo is sharp and well lit, and that it shows the results table.",
    });
  }
  return report;
}

/**
 * Aligns AI explanations with the report's abnormal markers. Any marker the
 * model skipped falls back to the offline reference library.
 */
export function mergeMarkerInsights(
  abnormal: readonly LabMarker[],
  aiInsights: readonly MarkerInsight[],
): MarkerInsight[] {
  const byName = new Map<string, MarkerInsight>();
  for (const insight of aiInsights) {
    const key = normaliseName(insight.name);
    if (key && !byName.has(key)) byName.set(key, insight);
  }
  const lookup = (name: string) => {
    const key = normaliseName(name);
    return key ? byName.get(key) : undefined;
  };
  return abnormal.map((marker) => {
    const match = lookup(marker.displayName) ?? lookup(marker.name);
    return match ? { ...match, name: marker.displayName } : referenceInsight(marker);
  });
}

export interface InsightCallbacks {
  /** Receives the overview as it streams in. */
  onOverviewDelta?: (fullTextSoFar: string) => void;
}

export async function generateInsights(
  provider: LLMProvider,
  markers: readonly LabMarker[],
  signal?: AbortSignal,
  callbacks: InsightCallbacks = {},
  context: InsightContext = {},
): Promise<ReportInsights> {
  const abnormal = abnormalMarkers(markers);
  const fallback = buildReferenceInsights(markers);

  const overviewTask = (async () => {
    let text = "";
    for await (const delta of provider.streamText({
      system: overviewSystem(context),
      messages: buildOverviewMessages(markers),
      signal,
    })) {
      text += delta;
      callbacks.onOverviewDelta?.(text);
    }
    return text.trim();
  })();

  const detailsTask =
    abnormal.length === 0
      ? Promise.resolve({ markers: [], doctorQuestions: fallback.doctorQuestions })
      : provider.generateJSON({
          schema: InsightsResponseSchema,
          schemaName: "lab_marker_explanations",
          system: insightsSystem(context),
          messages: buildInsightsMessages(markers),
          signal,
        });

  const [overview, details] = await Promise.all([overviewTask, detailsTask]);

  return {
    overview: overview || fallback.overview,
    markers: mergeMarkerInsights(abnormal, details.markers),
    doctorQuestions:
      details.doctorQuestions.length > 0 ? details.doctorQuestions : fallback.doctorQuestions,
    language: context.language ?? "en",
    source: "ai",
    provider: provider.id,
    model: provider.model,
    generatedAt: new Date().toISOString(),
  };
}
