import { ArrowDown, ArrowUp, Check, CircleHelp, TriangleAlert } from "lucide-react";

import type { MarkerStatus, Severity } from "@/lib/domain/schemas";
import { cn } from "@/lib/utils/cn";

const STATUS_LABEL: Record<MarkerStatus, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  abnormal: "Abnormal",
  unknown: "Not rated",
};

/** Tailwind classes per status; severe results always use the severe palette. */
export function statusTone(status: MarkerStatus, severity: Severity): string {
  if (severity === "severe") return "bg-severe-soft text-severe border-severe/30";
  switch (status) {
    case "normal":
      return "bg-normal-soft text-normal border-normal/30";
    case "low":
      return "bg-low-soft text-low border-low/30";
    case "high":
    case "abnormal":
      return "bg-high-soft text-high border-high/30";
    case "unknown":
      return "bg-unknown-soft text-unknown border-unknown/30";
  }
}

function StatusIcon({ status }: { status: MarkerStatus }) {
  const cls = "size-3.5";
  switch (status) {
    case "normal":
      return <Check aria-hidden className={cls} />;
    case "low":
      return <ArrowDown aria-hidden className={cls} />;
    case "high":
      return <ArrowUp aria-hidden className={cls} />;
    case "abnormal":
      return <TriangleAlert aria-hidden className={cls} />;
    case "unknown":
      return <CircleHelp aria-hidden className={cls} />;
  }
}

/** Status pill: icon + text, so meaning never relies on colour alone. */
export function StatusBadge({
  status,
  severity,
  className,
}: {
  status: MarkerStatus;
  severity: Severity;
  className?: string;
}) {
  const severityText = severity !== "none" && status !== "normal" ? ` · ${severity}` : "";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        statusTone(status, severity),
        className,
      )}
    >
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
      {severityText ? <span className="font-medium opacity-90">{severityText}</span> : null}
    </span>
  );
}
