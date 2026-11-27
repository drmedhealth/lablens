import { Siren } from "lucide-react";

import { CRITICAL_DETAIL, CRITICAL_HEADLINE, findCriticalValues } from "@/lib/domain/critical";
import type { LabReport } from "@/lib/domain/schemas";
import { formatMarkerValue } from "@/lib/domain/summary";

/** Prominent "contact a clinician promptly" banner for critical values. Renders nothing otherwise. */
export function CriticalCallout({ report }: { report: LabReport }) {
  const findings = findCriticalValues(report.markers);
  if (findings.length === 0) return null;

  return (
    <section
      role="alert"
      aria-labelledby="critical-callout-title"
      className="rounded-2xl border-2 border-severe bg-severe-soft p-4 text-fg"
    >
      <div className="flex items-start gap-3">
        <Siren aria-hidden className="mt-0.5 size-5 shrink-0 text-severe" />
        <div className="space-y-2">
          <h4 id="critical-callout-title" className="font-semibold text-fg">
            {CRITICAL_HEADLINE}
          </h4>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {findings.map(({ marker, direction, source }) => (
              <li key={marker.id}>
                <span className="font-semibold">{marker.displayName}</span>:{" "}
                {formatMarkerValue(marker)} (very {direction}
                {source === "lab" ? ", flagged critical by the lab" : ""})
              </li>
            ))}
          </ul>
          <p className="text-sm">{CRITICAL_DETAIL}</p>
        </div>
      </div>
    </section>
  );
}
