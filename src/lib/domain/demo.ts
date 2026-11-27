import sampleData from "@/data/sample-reports.json";

import { buildReferenceInsights } from "./insights";
import { normaliseExtraction } from "./normalize";
import { SampleReportsSchema, type LabReport } from "./schemas";

/**
 * Builds the bundled demo reports (three dated reports, so trends work too).
 * IDs are deterministic so demo state is stable between renders and reloads.
 */
export function buildDemoReports(): LabReport[] {
  const samples = SampleReportsSchema.parse(sampleData);
  return samples
    .map((sample) => {
      let counter = 0;
      const createdAt = new Date(`${sample.reportDate}T09:00:00`);
      const report = normaliseExtraction(sample, {
        source: "demo",
        fileName: sample.fileName,
        now: createdAt,
        createId: () => `demo-${sample.reportDate}-${counter++}`,
      });
      return { ...report, insights: buildReferenceInsights(report.markers, createdAt) };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
