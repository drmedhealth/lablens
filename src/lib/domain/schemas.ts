/**
 * Single source of truth for every domain type in LabLens.
 *
 * - "LLM" schemas describe exactly what a model must return. They use only
 *   required + nullable fields so they work with strict structured-output modes
 *   (Anthropic `output_config.format`, OpenAI `json_schema` strict, Gemini, Ollama).
 * - "Domain" schemas describe normalised data stored in IndexedDB and rendered in the UI.
 */
import { z } from "zod";

import { LanguageCodeSchema } from "./languages";

/* -------------------------------------------------------------------------- */
/* Providers & settings                                                        */
/* -------------------------------------------------------------------------- */

export const PROVIDER_IDS = ["anthropic", "openai", "gemini", "openrouter", "ollama"] as const;
export const ProviderIdSchema = z.enum(PROVIDER_IDS);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ProviderConfigSchema = z.object({
  model: z.string().trim().min(1, "Model name is required"),
  /** Only used by providers with a configurable endpoint (Ollama). */
  baseUrl: z.string().trim().nullable(),
});
export type ProviderConfig = z.infer<typeof ProviderConfigSchema>;

export const SCENE_QUALITIES = ["auto", "high", "low", "off"] as const;
export const SceneQualitySchema = z.enum(SCENE_QUALITIES);
export type SceneQuality = z.infer<typeof SceneQualitySchema>;

/* -------------------------------------------------------------------------- */
/* LLM: extraction                                                             */
/* -------------------------------------------------------------------------- */

export const LAB_FLAGS = [
  "low",
  "normal",
  "high",
  "critical_low",
  "critical_high",
  "abnormal",
] as const;
export const LabFlagSchema = z.enum(LAB_FLAGS);
export type LabFlag = z.infer<typeof LabFlagSchema>;

export const ExtractedMarkerSchema = z.object({
  name: z.string().describe("Marker name exactly as printed on the report"),
  value: z
    .number()
    .nullable()
    .describe("Numeric result. null when the result is not a number (e.g. 'Negative')"),
  valueText: z.string().describe("The result exactly as printed, e.g. '5.4', '<0.1', 'Negative'"),
  unit: z.string().nullable().describe("Unit as printed, e.g. 'mg/dL'. null if none"),
  referenceLow: z.number().nullable().describe("Lower bound of the reference range, or null"),
  referenceHigh: z.number().nullable().describe("Upper bound of the reference range, or null"),
  referenceText: z
    .string()
    .nullable()
    .describe("Reference range exactly as printed, e.g. '7-56' or '<200'"),
  flag: LabFlagSchema.nullable().describe("Flag printed by the lab (H/L/critical), or null"),
  panel: z.string().nullable().describe("Section heading, e.g. 'Lipid panel', or null"),
});
export type ExtractedMarker = z.infer<typeof ExtractedMarkerSchema>;

export const ExtractionSchema = z.object({
  reportDate: z
    .string()
    .nullable()
    .describe("Specimen collection date as YYYY-MM-DD, or null if not printed"),
  labName: z.string().nullable().describe("Laboratory name, or null"),
  markers: z.array(ExtractedMarkerSchema).describe("Every test result on the report"),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

/* -------------------------------------------------------------------------- */
/* LLM: explanations                                                           */
/* -------------------------------------------------------------------------- */

export const MarkerInsightSchema = z.object({
  name: z.string().describe("Marker name, matching the input"),
  whatItMeasures: z.string().describe("One or two plain-language sentences"),
  commonCauses: z.array(z.string()).describe("Common, non-alarming causes of this result"),
  lifestyleFactors: z.array(z.string()).describe("Lifestyle factors that commonly influence it"),
});
export type MarkerInsight = z.infer<typeof MarkerInsightSchema>;

export const InsightsResponseSchema = z.object({
  markers: z.array(MarkerInsightSchema),
  doctorQuestions: z.array(z.string()).describe("Specific questions to ask a clinician"),
});
export type InsightsResponse = z.infer<typeof InsightsResponseSchema>;

/* -------------------------------------------------------------------------- */
/* Domain                                                                      */
/* -------------------------------------------------------------------------- */

export const MARKER_STATUSES = ["low", "normal", "high", "abnormal", "unknown"] as const;
export const MarkerStatusSchema = z.enum(MARKER_STATUSES);
export type MarkerStatus = z.infer<typeof MarkerStatusSchema>;

export const SEVERITIES = ["none", "mild", "moderate", "severe"] as const;
export const SeveritySchema = z.enum(SEVERITIES);
export type Severity = z.infer<typeof SeveritySchema>;

export const ORGAN_SYSTEMS = [
  "liver",
  "kidneys",
  "heart",
  "blood",
  "thyroid",
  "metabolic",
  "other",
] as const;
export const OrganSystemSchema = z.enum(ORGAN_SYSTEMS);
export type OrganSystem = z.infer<typeof OrganSystemSchema>;

export const LabMarkerSchema = ExtractedMarkerSchema.extend({
  id: z.string(),
  /** Catalogue key (e.g. "alt") when the marker was recognised, otherwise null. */
  key: z.string().nullable(),
  displayName: z.string(),
  organ: OrganSystemSchema,
  status: MarkerStatusSchema,
  severity: SeveritySchema,
  /** True once the user corrected this value, unit, range or flag by hand. */
  userEdited: z.boolean().default(false),
});
export type LabMarker = z.infer<typeof LabMarkerSchema>;

export const INSIGHT_SOURCES = ["ai", "reference"] as const;

export const ReportInsightsSchema = InsightsResponseSchema.extend({
  overview: z.string(),
  /** Language the explanations are written in (the offline library is English only). */
  language: LanguageCodeSchema.default("en"),
  source: z.enum(INSIGHT_SOURCES),
  provider: ProviderIdSchema.nullable(),
  model: z.string().nullable(),
  generatedAt: z.string(),
});
export type ReportInsights = z.infer<typeof ReportInsightsSchema>;

export const REPORT_SOURCES = ["upload", "demo"] as const;

/**
 * Where the report date came from:
 * - "report": printed on the report and parsed unambiguously
 * - "estimated": missing or ambiguous, so the analysis day was used; the user should confirm it
 * - "user": set or confirmed by the user
 */
export const DATE_SOURCES = ["report", "estimated", "user"] as const;
export const DateSourceSchema = z.enum(DATE_SOURCES);
export type DateSource = z.infer<typeof DateSourceSchema>;

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const LabReportSchema = z.object({
  id: z.string(),
  /** Collection date (YYYY-MM-DD). Reports are keyed and sorted by this. */
  date: IsoDateSchema,
  dateSource: DateSourceSchema.default("report"),
  createdAt: z.string(),
  labName: z.string().nullable(),
  fileName: z.string().nullable(),
  /** SHA-256 of the uploaded file bytes, used to spot duplicate uploads. */
  sourceHash: z.string().nullable().default(null),
  source: z.enum(REPORT_SOURCES),
  markers: z.array(LabMarkerSchema),
  insights: ReportInsightsSchema.nullable(),
});
export type LabReport = z.infer<typeof LabReportSchema>;

/** Shape of the bundled demo data file. */
export const SampleReportsSchema = z.array(
  ExtractionSchema.extend({ reportDate: IsoDateSchema, fileName: z.string() }),
);
