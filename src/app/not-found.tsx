import { FileQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <PageShell>
      <section className="mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
          <FileQuestion aria-hidden className="size-7" />
        </span>
        <p className="text-sm font-semibold text-accent">404</p>
        <h1 className="text-3xl font-semibold tracking-tight text-fg">Page not found</h1>
        <p className="text-fg-muted">
          That page doesn&apos;t exist. Your reports are safe: they live in this browser, not at a
          URL.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:bg-accent-hover"
          >
            Back to LabLens
          </Link>
          <Link
            href="/privacy"
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-fg hover:border-border-strong"
          >
            Privacy
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
