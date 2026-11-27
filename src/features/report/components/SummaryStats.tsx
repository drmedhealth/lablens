import { ORGAN_LABELS } from "@/lib/domain/organs";
import type { LabReport } from "@/lib/domain/schemas";
import { isOutOfRange } from "@/lib/domain/status";

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs font-medium tracking-wide text-fg-muted uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-fg tabular-nums">{value}</p>
      {detail ? <p className="mt-0.5 truncate text-xs text-fg-muted">{detail}</p> : null}
    </div>
  );
}

/** Headline numbers for the active report. */
export function SummaryStats({ report }: { report: LabReport }) {
  const abnormal = report.markers.filter((m) => isOutOfRange(m.status));
  const severe = abnormal.filter((m) => m.severity === "severe" || m.severity === "moderate");
  const organs = [...new Set(abnormal.map((m) => m.organ))];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Stat
        label="Markers"
        value={String(report.markers.length)}
        detail={report.labName ?? undefined}
      />
      <Stat
        label="Out of range"
        value={String(abnormal.length)}
        detail={
          abnormal.length
            ? `${report.markers.length - abnormal.length} within range`
            : "All within range"
        }
      />
      <Stat
        label="Moderate or more"
        value={String(severe.length)}
        detail={severe.map((m) => m.displayName).join(", ") || "None"}
      />
      <Stat
        label="Systems flagged"
        value={String(organs.length)}
        detail={organs.map((o) => ORGAN_LABELS[o]).join(", ") || "None"}
      />
    </div>
  );
}
