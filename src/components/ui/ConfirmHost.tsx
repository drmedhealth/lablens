"use client";

import { useId, useState } from "react";

import { useConfirmStore } from "@/stores/confirmStore";

import { Button } from "./Button";
import { Dialog } from "./Dialog";

/** Renders the pending confirmation requested through `confirmAction`. */
export function ConfirmHost() {
  const pending = useConfirmStore((s) => s.pending);
  const settle = useConfirmStore((s) => s.settle);
  // The typed text belongs to one request, so a new request starts empty.
  const [draft, setDraft] = useState<{ owner: typeof pending; text: string }>({
    owner: null,
    text: "",
  });
  const typed = draft.owner === pending ? draft.text : "";
  const setTyped = (text: string) => setDraft({ owner: pending, text });
  const inputId = useId();

  const required = pending?.typedConfirmation;
  const canConfirm = !required || typed.trim() === required;

  return (
    <Dialog
      open={Boolean(pending)}
      onClose={() => settle(false)}
      role="alertdialog"
      title={pending?.title ?? ""}
      description={pending?.description}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => settle(false)} autoFocus>
            {pending?.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            variant={pending?.destructive === false ? "primary" : "danger"}
            size="sm"
            disabled={!canConfirm}
            onClick={() => settle(true)}
          >
            {pending?.confirmLabel ?? "Confirm"}
          </Button>
        </>
      }
    >
      {required ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canConfirm) settle(true);
          }}
          className="space-y-1.5"
        >
          <label htmlFor={inputId} className="block text-sm text-fg">
            Type <strong className="font-mono">{required}</strong> to confirm
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
          />
        </form>
      ) : null}
    </Dialog>
  );
}
