"use client";

import { BODY_ORGANS, ORGAN_LABELS, type BodyOrgan, type OrganActivity } from "@/lib/domain/organs";
import { cn } from "@/lib/utils/cn";

function dotClass(activity: OrganActivity): string {
  if (activity.severity === "none") return "bg-normal";
  if (activity.severity === "severe") return "bg-severe";
  return activity.direction === "low" ? "bg-low" : "bg-high";
}

/** Keyboard-accessible counterpart of the 3D organs: toggles the results filter. */
export function OrganLegend({
  activity,
  selected,
  onSelect,
}: {
  activity: Record<BodyOrgan, OrganActivity>;
  selected: BodyOrgan | null;
  onSelect: (organ: BodyOrgan) => void;
}) {
  return (
    <ul aria-label="Organ systems" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {BODY_ORGANS.map((organ) => {
        const a = activity[organ];
        const flagged = a.abnormalMarkers.length;
        return (
          <li key={organ}>
            <button
              type="button"
              aria-pressed={selected === organ}
              onClick={() => onSelect(organ)}
              title={flagged ? a.abnormalMarkers.join(", ") : "All markers in range"}
              className={cn(
                "glass flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors",
                selected === organ
                  ? "border-accent ring-1 ring-accent"
                  : "hover:border-border-strong",
              )}
            >
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", dotClass(a))} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{ORGAN_LABELS[organ]}</span>
                <span className="block text-xs text-fg-muted tabular-nums">
                  {a.totalMarkers === 0
                    ? "No markers"
                    : flagged
                      ? `${flagged} of ${a.totalMarkers} flagged`
                      : "All in range"}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
