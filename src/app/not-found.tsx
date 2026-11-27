import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-semibold text-accent">404</p>
      <h1 className="text-3xl font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="text-fg-muted">
        LabLens is a single-page app. Everything lives on the home page.
      </p>
      <Link
        href="/"
        className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:bg-accent-hover"
      >
        Back to LabLens
      </Link>
    </main>
  );
}
