import type { ChatMessage } from "@/lib/ai/types";
import { abnormalMarkers } from "@/lib/domain/insights";
import { LANGUAGE_PROMPT_NAMES, type LanguageCode } from "@/lib/domain/languages";
import type { LabMarker } from "@/lib/domain/schemas";
import type { Profile } from "@/lib/domain/settings";
import { formatRange } from "@/lib/domain/status";

import type { PreparedContent } from "./prepare";

export const EXTRACTION_SYSTEM = `You are a meticulous clinical laboratory data-extraction engine.
Extract every test result from the lab report you are given into the required JSON schema.

Rules:
- Include every marker that has a result, across all pages and panels.
- Copy names, results, units and reference ranges exactly as printed. Do not convert units.
- "value" is the numeric result, or null for non-numeric results such as "Negative".
- Fill referenceLow/referenceHigh only from the printed range; use null for a missing bound (e.g. "<200" has no low bound).
- "flag" reflects only what the lab printed (H, L, HH, LL, *, "critical"); use null when nothing is printed.
- "reportDate" is the specimen collection date as YYYY-MM-DD, or null if absent.
- PRIVACY: never output patient names, dates of birth, addresses, phone numbers, record numbers or clinician names in any field.
- If the document is not a laboratory report, return an empty "markers" array.`;

export function buildExtractionMessages(content: PreparedContent): ChatMessage[] {
  if (content.kind === "text") {
    return [
      {
        role: "user",
        text:
          "Here is the text of a lab report (identifiers may have been redacted as [REDACTED]).\n\n" +
          `<report>\n${content.text}\n</report>\n\nExtract all markers.`,
      },
    ];
  }
  return [
    {
      role: "user",
      text:
        content.attachments.length > 1
          ? `These ${content.attachments.length} images are consecutive pages of ONE lab report. Extract all markers from every page, without duplicating a marker that appears on two pages.`
          : "Extract all markers from this lab report.",
      attachments: content.attachments,
    },
  ];
}

const SAFETY_RULES = `- You are an educational assistant, not a clinician. Never diagnose, never suggest medicine doses, never tell the user to start or stop medication.
- Use plain, calm language at roughly an 8th-grade reading level. Avoid alarming wording.
- Mention that small deviations are common and context (fasting, hydration, exercise, medicines) matters.
- Encourage discussing results with a qualified healthcare professional.`;

export const INSIGHTS_SYSTEM = `You explain blood test results to patients.
${SAFETY_RULES}

For each out-of-range marker provided, return:
- whatItMeasures: 1–2 sentences on what the marker is and why it is tested.
- commonCauses: 3–5 common, everyday reasons for this direction of result (low vs high), most common first.
- lifestyleFactors: 2–5 lifestyle factors known to influence it.
Then return 4–8 specific, practical doctorQuestions tailored to these results.`;

export const OVERVIEW_SYSTEM = `You summarise blood test results for patients.
${SAFETY_RULES}
Write 120–180 words of flowing plain text (no headings, no lists, no Markdown). Start directly with the summary.`;

/** Optional context for explanations: output language and the user's profile. */
export interface InsightContext {
  language?: LanguageCode;
  profile?: Pick<Profile, "sex" | "ageYears"> | null;
}

/** "40-49" style age band; the exact age is never sent. */
export function ageBand(age: number): string {
  const start = Math.floor(age / 10) * 10;
  return `${start}-${start + 9}`;
}

/** Extra system-prompt rules for the chosen language and optional profile. */
export function contextRules(context: InsightContext = {}): string {
  const rules: string[] = [];
  const language = context.language ?? "en";
  if (language !== "en") {
    rules.push(
      `- Write all of your output in ${LANGUAGE_PROMPT_NAMES[language]}. In JSON, keep every "name" field exactly as given in the input (do not translate marker names), and translate every other text field.`,
    );
  }
  const profile = context.profile;
  if (profile && (profile.sex || profile.ageYears != null)) {
    const parts = [
      profile.sex ? `sex: ${profile.sex}` : null,
      profile.ageYears != null ? `age band: ${ageBand(profile.ageYears)}` : null,
    ].filter(Boolean);
    rules.push(
      `- Optional context the user chose to share (${parts.join(", ")}). Use it only to tailor general explanations; do not assume anything else.`,
    );
  }
  return rules.length > 0 ? `\n${rules.join("\n")}` : "";
}

export function insightsSystem(context: InsightContext = {}): string {
  return INSIGHTS_SYSTEM + contextRules(context);
}

export function overviewSystem(context: InsightContext = {}): string {
  return OVERVIEW_SYSTEM + contextRules(context);
}

function describeMarker(m: LabMarker): string {
  const value = m.value ?? m.valueText;
  return `${m.displayName}: ${value}${m.unit ? ` ${m.unit}` : ""} (reference ${formatRange(m)}) -> ${m.status}${
    m.severity === "none" ? "" : `, ${m.severity}`
  }`;
}

/** Only structured marker data is sent: never the original file or identifiers. */
function resultsBlock(markers: readonly LabMarker[]): string {
  const abnormal = abnormalMarkers(markers);
  const normal = markers.filter((m) => !abnormal.includes(m));
  return [
    "Out-of-range markers:",
    ...(abnormal.length ? abnormal.map((m) => `- ${describeMarker(m)}`) : ["- none"]),
    "",
    `Within range: ${normal.map((m) => m.displayName).join(", ") || "none"}`,
  ].join("\n");
}

export function buildInsightsMessages(markers: readonly LabMarker[]): ChatMessage[] {
  return [{ role: "user", text: `${resultsBlock(markers)}\n\nExplain the out-of-range markers.` }];
}

export function buildOverviewMessages(markers: readonly LabMarker[]): ChatMessage[] {
  return [{ role: "user", text: `${resultsBlock(markers)}\n\nWrite the overview.` }];
}
