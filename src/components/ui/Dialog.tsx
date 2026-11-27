"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Button } from "./Button";

/**
 * Centred modal built on the native <dialog> element: focus is trapped, Escape
 * closes it, the page behind is inert, and focus returns to the trigger.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  role = "dialog",
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Use "alertdialog" for confirmations of destructive actions. */
  role?: "dialog" | "alertdialog";
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={cn(
        "modal m-auto max-h-[90dvh] w-[min(92vw,520px)] rounded-2xl border border-border bg-bg-elevated p-0 text-fg shadow-2xl open:flex open:flex-col",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          {description ? (
            <div id={descId} className="mt-1 text-sm text-fg-muted">
              {description}
            </div>
          ) : null}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
          <X aria-hidden className="size-5" />
        </Button>
      </header>
      {children ? <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div> : null}
      {footer ? (
        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
