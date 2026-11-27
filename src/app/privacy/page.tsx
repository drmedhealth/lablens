import type { Metadata } from "next";
import Link from "next/link";

import { PageShell, Prose, Section } from "@/components/layout/PageShell";
import { SITE } from "@/lib/config/site";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How LabLens handles your data: no LabLens server, no analytics, no cookies. Reports and keys stay in your browser; requests go directly to the AI provider you choose.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PageShell>
      <Prose
        title="Privacy"
        lead="LabLens has no server of its own and no accounts. Your reports, settings and API keys stay in your browser. The only thing that leaves your device is what you send to the AI provider you choose."
        updated="November 2026"
      >
        <Section id="summary" title="In short">
          <ul>
            <li>
              <strong>No LabLens backend.</strong> The site is a set of static files. There is no
              database of ours, and no health data is ever sent to us.
            </li>
            <li>
              <strong>No analytics, trackers or cookies.</strong> LabLens doesn&apos;t use any.
            </li>
            <li>
              <strong>Bring your own key.</strong> Your browser talks directly to the AI provider
              you pick, using your key and your account.
            </li>
          </ul>
        </Section>

        <Section id="stored" title="What is stored on your device">
          <ul>
            <li>
              <strong>IndexedDB:</strong> your analysed reports (extracted markers, dates,
              explanations, any corrections you make), and a non-extractable AES-GCM device key used
              to encrypt your API keys.
            </li>
            <li>
              <strong>localStorage:</strong> your settings (provider, model, toggles, explanation
              language, units, and the optional profile: sex, age, height and weight), your API keys
              encrypted with the device key, your theme, and a few interface flags (for example,
              whether you dismissed the guide).
            </li>
            <li>
              <strong>Service worker cache:</strong> the app&apos;s own files (HTML, scripts,
              styles, icons) so it opens offline. It never caches provider requests or responses.
            </li>
            <li>
              Your original PDF or photo is <strong>not</strong> stored. It is read in memory and
              discarded.
            </li>
          </ul>
          <p>
            You can export all of this (except API keys) as a backup file, and delete everything
            with <strong>Delete all my data</strong> in Settings.
          </p>
        </Section>

        <Section id="sent" title="What is sent to your AI provider">
          <p>
            Requests go from your browser straight to the provider you selected (Anthropic, OpenAI,
            Google Gemini, OpenRouter, or Ollama on your own machine). Nothing passes through
            LabLens.
          </p>
          <ul>
            <li>
              <strong>Reading a report:</strong> for a PDF with a text layer and redaction on, only
              the extracted text, after LabLens has tried to remove labelled identifiers such as
              name, date of birth and IDs. Redaction is best-effort and can miss identifiers.
              Otherwise the PDF itself, or for photos and scanned PDFs the image(s), are sent as-is,
              including anything printed on them. File names are never sent.
            </li>
            <li>
              <strong>Explanations:</strong> only structured results (marker names, values, units,
              reference ranges and status), the explanation language you chose and, if you set one,
              your age band and sex. Never the file, your exact age, height or weight.
            </li>
            <li>
              <strong>Test connection:</strong> a minimal request to check the key and model.
            </li>
          </ul>
          <p>
            Your provider processes this under its own terms and privacy policy, which you agreed to
            when you created your key. Check whether your provider retains or trains on API data.
            LabLens makes no calls to any other public API.
          </p>
        </Section>

        <Section id="hosting" title="Hosting and server logs">
          <p>
            The site is hosted on Render as a static site. Like any web host, Render keeps standard
            access logs (IP address, user agent, requested path and time). These requests only load
            the app&apos;s files; no health data or API keys are ever part of them.
          </p>
        </Section>

        <Section id="phi" title="Clinical use and patient data">
          <p>
            LabLens is for personal, educational use. Don&apos;t use it with patient health
            information (PHI) in a clinical setting unless you have your own Business Associate
            Agreement (BAA) or equivalent agreement with your AI provider covering that use.
          </p>
        </Section>

        <Section id="security" title="Security">
          <p>
            API keys are encrypted at rest with AES-GCM using a non-extractable key generated on
            your device. Anyone with access to your unlocked browser profile can still use the app
            with your keys. Details are in the project&apos;s{" "}
            <a href={`${SITE.repoUrl}/blob/main/SECURITY.md`} target="_blank" rel="noreferrer">
              security policy
            </a>
            .
          </p>
        </Section>

        <Section id="contact" title="Questions">
          <p>
            Open an issue on{" "}
            <a href={SITE.newIssueUrl} target="_blank" rel="noreferrer">
              GitHub
            </a>
            . Please never include real health data or API keys in an issue. See also the{" "}
            <Link href="/terms">terms of use</Link>.
          </p>
        </Section>
      </Prose>
    </PageShell>
  );
}
