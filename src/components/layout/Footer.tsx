import { Star } from "lucide-react";
import Link from "next/link";

import { Disclaimer } from "@/components/ui/Disclaimer";
import { SITE } from "@/lib/config/site";

import { GithubMark } from "./GithubMark";
import { Logo } from "./Logo";

const LINK = "rounded text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border print:hidden">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        <Disclaimer />
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="max-w-md text-sm text-fg-muted">
              Open-source, local-first lab report interpreter. Your files and keys stay in your
              browser. MIT licensed.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
            <a
              href={SITE.repoUrl}
              target="_blank"
              rel="noreferrer"
              className={`${LINK} inline-flex items-center gap-1.5`}
            >
              <GithubMark /> GitHub repository
            </a>
            <a
              href={SITE.repoUrl}
              target="_blank"
              rel="noreferrer"
              className={`${LINK} inline-flex items-center gap-1.5`}
            >
              <Star aria-hidden className="size-4" /> Star on GitHub
            </a>
            <a href={SITE.newIssueUrl} target="_blank" rel="noreferrer" className={LINK}>
              Report an issue
            </a>
            <Link href="/privacy" className={LINK}>
              Privacy
            </Link>
            <Link href="/terms" className={LINK}>
              Terms &amp; accessibility
            </Link>
            <Link href="/support" className={LINK}>
              Support
            </Link>
          </nav>
        </div>
        <p className="border-t border-border pt-6 text-center text-sm text-fg-muted">
          Developed by <span className="font-semibold text-fg">{SITE.developer}</span>
        </p>
      </div>
    </footer>
  );
}
