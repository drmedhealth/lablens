import type { Metadata } from "next";
import Link from "next/link";

import { PageShell, Prose, Section } from "@/components/layout/PageShell";
import { SITE } from "@/lib/config/site";

export const metadata: Metadata = {
  title: "Terms and accessibility",
  description:
    "LabLens terms of use (educational only, not medical advice, MIT licensed, no warranty) and accessibility statement.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PageShell>
      <Prose
        title="Terms of use"
        lead="Please read these before relying on anything LabLens shows you."
        updated="November 2026"
      >
        <Section id="educational" title="Educational use only">
          <p>
            LabLens helps you read and understand lab reports. It is{" "}
            <strong>not medical advice, a diagnosis or a treatment recommendation</strong>, and it
            does not replace a qualified healthcare professional who knows your history. AI models
            make mistakes, including misreading values from a file; always check results against
            your original report and discuss them with your clinician.
          </p>
          <p>
            LabLens is <strong>not a medical device</strong> and has not been cleared or approved by
            the FDA or any other regulator.
          </p>
        </Section>

        <Section id="emergency" title="Emergencies">
          <p>
            If you feel unwell or think you may have a medical emergency,{" "}
            <strong>call your local emergency number</strong> or contact a clinician straight away.
            Never delay seeking care because of something LabLens shows you.
          </p>
        </Section>

        <Section id="api" title="Your AI provider, usage and costs">
          <p>
            You use your own API key with the provider you choose. You are responsible for that
            account, its usage and any costs, and for complying with the provider&apos;s terms.
            Prefer keys with spending limits and revoke keys you no longer use. See the{" "}
            <Link href="/privacy">privacy page</Link> for exactly what is sent.
          </p>
        </Section>

        <Section id="license" title="License and warranty">
          <p>
            LabLens is open-source software under the{" "}
            <a href={`${SITE.repoUrl}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
              MIT license
            </a>
            . It is provided <strong>&ldquo;as is&rdquo;, without warranty of any kind</strong>,
            express or implied. The authors are not liable for any claim, damages or other liability
            arising from its use.
          </p>
        </Section>

        <Section id="accessibility" title="Accessibility statement">
          <p>
            We aim to meet <strong>WCAG 2.2 level AA</strong>. LabLens supports light, dark and
            system themes with AA colour contrast, full keyboard use (including a Ctrl/Cmd+K command
            palette), visible focus, screen-reader labels, status shown with text and icons rather
            than colour alone, table alternatives for charts, a static fallback for the 3D view, and
            your system&apos;s reduced-motion setting.
          </p>
          <p>
            Known limitations: the 3D body is decorative and its information is repeated in the
            organ buttons and results table; AI-generated text may not always meet plain-language
            goals.
          </p>
          <p>
            If something is hard to use,{" "}
            <a href={SITE.newIssueUrl} target="_blank" rel="noreferrer">
              open an issue on GitHub
            </a>{" "}
            and we&apos;ll try to fix it.
          </p>
        </Section>
      </Prose>
    </PageShell>
  );
}
