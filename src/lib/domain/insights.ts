import { getMarkerReference } from "./catalogue";
import { BODY_ORGANS, ORGAN_LABELS } from "./organs";
import type { LabMarker, MarkerInsight, OrganSystem, ReportInsights } from "./schemas";
import { isOutOfRange, SEVERITY_RANK } from "./status";

export function abnormalMarkers(markers: readonly LabMarker[]): LabMarker[] {
  return markers
    .filter((m) => isOutOfRange(m.status))
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
}

function directionWord(marker: LabMarker): string {
  if (marker.status === "low") return "lower";
  if (marker.status === "high") return "higher";
  return "outside the usual range";
}

/** Explanation for one marker from the offline reference library. */
export function referenceInsight(marker: LabMarker): MarkerInsight {
  const ref = getMarkerReference(marker.key);
  if (!ref) {
    return {
      name: marker.displayName,
      whatItMeasures:
        "This marker is not in LabLens's offline library yet. Connect an AI provider for a tailored explanation, or ask your clinician what it measures.",
      commonCauses: [],
      lifestyleFactors: [],
    };
  }
  return {
    name: marker.displayName,
    whatItMeasures: ref.whatItMeasures,
    commonCauses: [...(marker.status === "low" ? ref.causesLow : ref.causesHigh)],
    lifestyleFactors: [...ref.lifestyle],
  };
}

const ORGAN_QUESTIONS: Readonly<Record<OrganSystem, (names: string) => string>> = {
  liver: (n) =>
    `My ${n} came back outside the reference range. Could any of my medicines, supplements or alcohol intake explain this, and should it be re-checked?`,
  kidneys: (n) =>
    `What does my ${n} result say about my kidney function, and could hydration on the day of the test have affected it?`,
  heart: (n) =>
    `Given my ${n}, what is my overall cardiovascular risk, and which lifestyle changes or treatments would you recommend?`,
  blood: (n) =>
    `My ${n} is outside the usual range. Do I need further tests, for example iron studies, B12 or folate?`,
  thyroid: (n) => `Is my ${n} result something to follow up with repeat thyroid testing?`,
  metabolic: (n) =>
    `Does my ${n} suggest I should be screened for prediabetes or a vitamin deficiency, and how often should I re-test?`,
  other: (n) => `What could explain my ${n} result, and does it need any follow-up?`,
};

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Rule-based "questions to ask your doctor", grouped by organ system. */
export function buildDoctorQuestions(markers: readonly LabMarker[]): string[] {
  const abnormal = abnormalMarkers(markers);
  const questions: string[] = [];
  const organs: readonly OrganSystem[] = [...BODY_ORGANS, "other"];

  for (const organ of organs) {
    const names = abnormal.filter((m) => m.organ === organ).map((m) => m.displayName);
    if (names.length > 0) questions.push(ORGAN_QUESTIONS[organ](listNames(names)));
  }

  if (abnormal.length > 0) {
    questions.push("Which of these results matter most for me, and which can be safely watched?");
    questions.push("When should I repeat these tests, and should I fast beforehand?");
  } else {
    questions.push("All my results are within range. Is there anything you would still monitor?");
  }
  return questions;
}

export function buildReferenceOverview(markers: readonly LabMarker[]): string {
  const abnormal = abnormalMarkers(markers);
  if (markers.length === 0) return "No markers were found in this report.";
  if (abnormal.length === 0) {
    return `All ${markers.length} markers in this report are within their reference ranges.`;
  }
  const organs = [...new Set(abnormal.map((m) => ORGAN_LABELS[m.organ].toLowerCase()))];
  const highlights = abnormal
    .slice(0, 3)
    .map((m) => `${m.displayName} is ${directionWord(m)} than the reference range`);
  return (
    `${abnormal.length} of ${markers.length} markers are outside their reference ranges, ` +
    `mainly related to ${listNames(organs)}. ${highlights.join("; ")}. ` +
    "Small deviations are common and often explained by diet, hydration or timing of the test. " +
    "Discuss the results with your clinician."
  );
}

/** Complete offline insights: used in demo mode and when no key is configured. */
export function buildReferenceInsights(
  markers: readonly LabMarker[],
  now = new Date(),
): ReportInsights {
  return {
    overview: buildReferenceOverview(markers),
    markers: abnormalMarkers(markers).map(referenceInsight),
    doctorQuestions: buildDoctorQuestions(markers),
    language: "en",
    source: "reference",
    provider: null,
    model: null,
    generatedAt: now.toISOString(),
  };
}
