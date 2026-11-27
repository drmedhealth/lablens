import {
  Cpu,
  Database,
  FileScan,
  KeyRound,
  LineChart,
  MessageCircleQuestion,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Reveal } from "@/components/ui/Reveal";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileScan,
    title: "1. Extract",
    body: "A vision model reads your PDF or photo and returns every marker, value, unit, range and flag as validated JSON.",
  },
  {
    icon: Sparkles,
    title: "2. Explain",
    body: "Out-of-range markers are explained in plain language: what they measure, common causes and lifestyle factors.",
  },
  {
    icon: LineChart,
    title: "3. Track",
    body: "Each report is saved locally by date, so LabLens can chart how your markers move between tests.",
  },
  {
    icon: MessageCircleQuestion,
    title: "4. Prepare",
    body: "Get tailored questions for your doctor and export a printable PDF or Markdown summary.",
  },
];

const PRIVACY: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: KeyRound,
    title: "Bring your own key",
    body: "Keys are encrypted with AES-GCM using a non-extractable device key held in IndexedDB. LabLens has no server that could see them.",
  },
  {
    icon: ShieldCheck,
    title: "Redact before sending",
    body: "For text PDFs, names, dates of birth and IDs are stripped on your device and only the redacted text is sent to the model.",
  },
  {
    icon: Database,
    title: "Local-first storage",
    body: "Reports live in your browser's IndexedDB. Delete one or all of them at any time; nothing is synced anywhere.",
  },
  {
    icon: Cpu,
    title: "Fully offline option",
    body: "Point LabLens at Ollama on your own machine and no data leaves your computer at all.",
  },
];

function Grid({ items }: { items: typeof STEPS }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ icon: Icon, title, body }, i) => (
        <Reveal key={title} delay={i * 0.06}>
          <Card className="h-full p-5 transition-transform duration-300 hover:-translate-y-1">
            <span
              aria-hidden
              className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent"
            >
              <Icon className="size-5" />
            </span>
            <h3 className="mt-4 font-semibold text-fg">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{body}</p>
          </Card>
        </Reveal>
      ))}
    </div>
  );
}

export function InfoSections() {
  return (
    <>
      <section
        id="how-it-works"
        aria-labelledby="how-title"
        className="mx-auto mt-24 max-w-7xl scroll-mt-20 px-4 sm:px-6"
      >
        <Reveal className="mb-8 max-w-2xl">
          <h2 id="how-title" className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            How it works
          </h2>
          <p className="mt-2 text-fg-muted">
            From a blurry phone photo to a clear summary in under a minute.
          </p>
        </Reveal>
        <Grid items={STEPS} />
      </section>

      <section
        id="privacy"
        aria-labelledby="privacy-title"
        className="mx-auto mt-24 max-w-7xl scroll-mt-20 px-4 sm:px-6"
      >
        <Reveal className="mb-8 max-w-2xl">
          <h2
            id="privacy-title"
            className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl"
          >
            Private by design
          </h2>
          <p className="mt-2 text-fg-muted">
            LabLens is a static site. Every request goes straight from your browser to the AI
            provider you choose.
          </p>
        </Reveal>
        <Grid items={PRIVACY} />
      </section>
    </>
  );
}
