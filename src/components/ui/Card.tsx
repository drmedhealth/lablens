import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass rounded-2xl", className)} {...rest} />;
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 id={id} className="text-base font-semibold tracking-tight text-fg">
            {title}
          </h3>
          {description ? <p className="mt-0.5 text-sm text-fg-muted">{description}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}
