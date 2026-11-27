import { Disclaimer } from "@/components/ui/Disclaimer";

import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border print:hidden">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        <Disclaimer />
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="max-w-md text-sm text-fg-muted">
              Open-source, local-first lab report interpreter. Your files and keys stay in your
              browser.
            </p>
          </div>
          <p className="text-sm text-fg-muted">
            MIT licensed · Built with Next.js, Three.js and your own AI key.
          </p>
        </div>
        <p className="border-t border-border pt-6 text-center text-sm text-fg-muted">
          Developed by <span className="font-semibold text-fg">Dr. Nilesh Panchal</span>
        </p>
      </div>
    </footer>
  );
}
