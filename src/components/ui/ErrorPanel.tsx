import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Inline error callout with an optional hint and actions. */
export function ErrorPanel({
  title,
  message,
  hint,
  actions,
}: {
  title: string;
  message: string;
  hint?: string | null;
  actions?: ReactNode;
}) {
  return (
    <div role="alert" className="rounded-2xl border border-severe/30 bg-severe-soft p-4">
      <div className="flex items-start gap-3">
        <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-severe" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-fg">{title}</p>
          <p className="text-sm break-words text-fg-muted">{message}</p>
          {hint ? <p className="text-sm text-fg">{hint}</p> : null}
          {actions ? <div className="flex flex-wrap gap-2 pt-2">{actions}</div> : null}
        </div>
      </div>
    </div>
  );
}
