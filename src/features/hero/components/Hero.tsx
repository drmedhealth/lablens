"use client";

import { motion } from "framer-motion";
import { FlaskConical, Lock, Sparkles, Upload } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { useReportStore } from "@/stores/reportStore";
import { useUiStore } from "@/stores/uiStore";

import { BodyScene } from "./BodyScene";

const HIGHLIGHTS = [
  { icon: Lock, text: "Files and keys stay in your browser" },
  { icon: Sparkles, text: "Bring your own AI key, or run Ollama locally" },
  { icon: FlaskConical, text: "Plain-language explanations and trends" },
] as const;

function scrollToWorkspace() {
  document.getElementById("workspace")?.scrollIntoView({ block: "start" });
}

export function Hero() {
  const requestUpload = useUiStore((s) => s.requestUpload);
  const setActiveTab = useUiStore((s) => s.setActiveTab);
  const setMode = useReportStore((s) => s.setMode);

  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:pt-16"
    >
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-7"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-violet-soft px-3 py-1 text-xs font-semibold text-violet">
            <span aria-hidden className="size-1.5 rounded-full bg-violet" />
            Open source · Local-first · BYOK
          </span>
          <h1
            id="hero-title"
            className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance text-fg sm:text-5xl lg:text-6xl"
          >
            Understand your blood test <span className="text-accent">in plain language.</span>
          </h1>
          <p className="max-w-xl text-lg text-pretty text-fg-muted">
            Upload a lab report PDF or photo. LabLens extracts every marker, flags what&apos;s
            outside the range, explains it simply, tracks trends over time, and drafts questions for
            your doctor.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              size="lg"
              leftIcon={<Upload aria-hidden className="size-5" />}
              onClick={() => {
                scrollToWorkspace();
                requestUpload();
              }}
            >
              Upload a report
            </Button>
            <Button
              size="lg"
              variant="secondary"
              leftIcon={<FlaskConical aria-hidden className="size-5" />}
              onClick={() => {
                useUiStore.getState().markDemoExplored();
                setMode("demo");
                setActiveTab("results");
                scrollToWorkspace();
              }}
            >
              Explore the demo
            </Button>
          </div>
          <ul className="space-y-2.5">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 text-sm text-fg-muted">
                <Icon aria-hidden className="size-4 text-accent" />
                {text}
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <BodyScene />
        </motion.div>
      </div>
    </section>
  );
}
