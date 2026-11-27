import { Coffee, ExternalLink, HandHeart, Heart, ShieldAlert, Wallet } from "lucide-react";
import type { Metadata } from "next";

import { PageShell, Prose, Section } from "@/components/layout/PageShell";
import { SITE } from "@/lib/config/site";
import { CopyButton } from "@/features/support/components/CopyButton";
import { qrSvg } from "@/features/support/lib/qr";
import { SUPPORT, supportLinks, type SupportLink } from "@/lib/support";

export const metadata: Metadata = {
  title: "Support the project",
  description:
    "LabLens is free and open source. Donations help with hosting and development. GitHub Sponsors, Ko-fi, Buy Me a Coffee, Bitcoin and Ethereum.",
  alternates: { canonical: "/support" },
};

const ICONS: Record<SupportLink["id"], typeof Heart> = {
  githubSponsors: Heart,
  kofi: Coffee,
  buyMeACoffee: Coffee,
};

async function Address({ name, value, note }: { name: string; value: string; note: string }) {
  const svg = await qrSvg(value);
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row">
      <div
        role="img"
        aria-label={`QR code for the ${name} address`}
        className="size-40 shrink-0 overflow-hidden rounded-xl bg-[#ffffff] [&_svg]:size-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0 space-y-2">
        <h3 className="flex items-center gap-2 font-semibold text-fg">
          <Wallet aria-hidden className="size-4 text-accent" />
          {name}
        </h3>
        <p className="font-mono text-sm break-all text-fg" translate="no">
          {value}
        </p>
        <p className="text-sm text-fg-muted">{note}</p>
        <CopyButton value={value} label={`${name} address`} />
      </div>
    </div>
  );
}

export default function SupportPage() {
  const links = supportLinks();
  const domain = new URL(SITE.url).host;
  return (
    <PageShell>
      <Prose
        title="Support LabLens"
        lead="LabLens is free and open source. You bring your own AI key, so there is nothing to buy and nothing to unlock. If it helped you, a donation helps pay for hosting and keeps development going. Thank you, and no pressure."
      >
        <Section title="Donate">
          <div className="flex flex-wrap gap-3">
            {links.map((link) => {
              const Icon = ICONS[link.id];
              return (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg! no-underline! shadow-card hover:bg-accent-hover"
                >
                  <Icon aria-hidden className="size-4" />
                  {link.label}
                  <ExternalLink aria-hidden className="size-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              );
            })}
          </div>
        </Section>

        <Section title="Crypto">
          <p
            role="note"
            className="flex items-start gap-2 rounded-2xl border border-high/40 bg-high-soft p-4 text-fg"
          >
            <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-high" />
            <span>
              Only send to the addresses shown on the official site ({domain}) or the official
              GitHub repo ({SITE.repoUrl.replace("https://", "")}). Forks may change them.
            </span>
          </p>
          <div className="space-y-4">
            <Address
              name="Bitcoin (BTC)"
              value={SUPPORT.btc}
              note="Native SegWit (bc1) address. Send Bitcoin only."
            />
            <Address
              name="Ethereum (ETH)"
              value={SUPPORT.eth}
              note="Send on Ethereum mainnet only. Tokens sent on other networks may be lost."
            />
          </div>
        </Section>

        <Section title="Other ways to help">
          <ul>
            <li>
              <a href={SITE.repoUrl} target="_blank" rel="noreferrer">
                Star the repository
              </a>{" "}
              so others can find it.
            </li>
            <li>
              <a href={SITE.newIssueUrl} target="_blank" rel="noreferrer">
                Report a bug or suggest a feature
              </a>
              .
            </li>
            <li>Share LabLens with someone who struggles to read their lab results.</li>
          </ul>
          <p className="flex items-center gap-2">
            <HandHeart aria-hidden className="size-4 text-accent" /> Developed by {SITE.developer}.
          </p>
        </Section>
      </Prose>
    </PageShell>
  );
}
