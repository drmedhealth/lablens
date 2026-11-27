"use client";

import { useEffect } from "react";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[LabLens] route error", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-fg">Something went wrong</h1>
      <p className="text-fg-muted">
        An unexpected error occurred. Your saved reports and keys are still stored safely in this
        browser.
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:bg-accent-hover"
      >
        Try again
      </button>
    </main>
  );
}
