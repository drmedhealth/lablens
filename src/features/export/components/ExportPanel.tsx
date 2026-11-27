"use client";

import { Copy, FileDown, MessageCircleQuestion, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import type { LabReport } from "@/lib/domain/schemas";

import { exportMarkdown, printSummary } from "../lib/actions";
import { ShareCard } from "./ShareCard";

export function ExportPanel({ report }: { report: LabReport }) {
  const questions = report.insights?.doctorQuestions ?? [];

  const copyQuestions = async () => {
    try {
      await navigator.clipboard.writeText(questions.map((q, i) => `${i + 1}. ${q}`).join("\n"));
      toast.success("Questions copied to clipboard");
    } catch {
      toast.error("Couldn't access the clipboard");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card className="p-5">
        <CardHeader
          icon={<MessageCircleQuestion className="size-5" />}
          title="Questions to ask your doctor"
          description="Tailored to the out-of-range markers in this report."
          action={
            questions.length > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Copy aria-hidden className="size-4" />}
                onClick={() => void copyQuestions()}
              >
                Copy
              </Button>
            ) : null
          }
        />
        {questions.length > 0 ? (
          <ol className="mt-5 space-y-3">
            {questions.map((q, i) => (
              <li
                key={q}
                className="flex gap-3 rounded-xl border border-border bg-surface p-3 text-sm"
              >
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-soft text-xs font-semibold text-violet"
                >
                  {i + 1}
                </span>
                <span className="text-fg">{q}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-fg-muted">
            Generate explanations to get suggested questions.
          </p>
        )}
      </Card>

      <Card className="h-fit p-5">
        <CardHeader
          icon={<FileDown className="size-5" />}
          title="Export summary"
          description="Results, explanations, questions and the disclaimer, in a portable format."
        />
        <div className="mt-5 flex flex-col gap-3">
          <Button
            leftIcon={<Printer aria-hidden className="size-4" />}
            onClick={printSummary}
            aria-keyshortcuts="Control+P"
          >
            Print or save as PDF
          </Button>
          <Button
            variant="secondary"
            leftIcon={<FileDown aria-hidden className="size-4" />}
            onClick={() => exportMarkdown(report)}
          >
            Download Markdown
          </Button>
          <p className="text-xs text-fg-muted">
            Exports are generated on your device. Choose &ldquo;Save as PDF&rdquo; in the print
            dialog for a PDF file.
          </p>
        </div>
      </Card>

      {report.source === "upload" ? (
        <div className="lg:col-start-2">
          <ShareCard report={report} />
        </div>
      ) : null}
    </div>
  );
}
