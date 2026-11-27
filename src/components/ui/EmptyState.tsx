import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <span
        aria-hidden
        className="grid size-12 place-items-center rounded-2xl bg-violet-soft text-violet"
      >
        {icon}
      </span>
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      <p className="max-w-md text-sm text-fg-muted">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
