import type { ReactNode } from "react";

import { Footer } from "./Footer";
import { Header } from "./Header";

/** App shell for content pages (privacy, terms, support, 404). */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Header variant="page" />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Footer />
    </>
  );
}

/** Readable column for long-form pages. */
export function Prose({
  title,
  lead,
  updated,
  children,
}: {
  title: string;
  lead?: ReactNode;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <header className="mb-8 space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{title}</h1>
        {lead ? <p className="text-lg text-fg-muted">{lead}</p> : null}
        {updated ? <p className="text-sm text-fg-subtle">Last updated {updated}</p> : null}
      </header>
      <div className="prose-lablens space-y-8">{children}</div>
    </article>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className="scroll-mt-20 space-y-3"
    >
      <h2 id={id ? `${id}-title` : undefined} className="text-xl font-semibold text-fg">
        {title}
      </h2>
      <div className="space-y-3 text-fg-muted [&_a]:text-accent [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-fg">
        {children}
      </div>
    </section>
  );
}
