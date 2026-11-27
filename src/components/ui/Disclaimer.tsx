import { ShieldAlert } from "lucide-react";

import { DISCLAIMER_DETAIL, DISCLAIMER_HEADLINE } from "@/lib/domain/summary";
import { cn } from "@/lib/utils/cn";

/** Medical disclaimer. `compact` is used inline next to results. */
export function Disclaimer({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <aside
      aria-label="Medical disclaimer"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-high/30 bg-high-soft text-fg",
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        className,
      )}
    >
      <ShieldAlert
        aria-hidden
        className={cn("shrink-0 text-high", compact ? "size-4" : "mt-0.5 size-5")}
      />
      <p>
        <strong className="font-semibold">{DISCLAIMER_HEADLINE}</strong> {DISCLAIMER_DETAIL}
      </p>
    </aside>
  );
}
