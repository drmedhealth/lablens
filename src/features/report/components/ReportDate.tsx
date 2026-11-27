"use client";

import { CalendarClock, Check, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import type { LabReport } from "@/lib/domain/schemas";
import { formatDate } from "@/lib/utils/format";
import { useReportStore } from "@/stores/reportStore";

function DateForm({
  report,
  submitLabel,
  onDone,
}: {
  report: LabReport;
  submitLabel: string;
  onDone?: () => void;
}) {
  const setReportDate = useReportStore((s) => s.setReportDate);
  const [value, setValue] = useState(report.date);
  const [saving, setSaving] = useState(false);
  const id = useId();

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await setReportDate(report.id, value);
          toast.success(`Report date set to ${formatDate(value)}`);
          onDone?.();
        } catch (error) {
          toast.error("Couldn't save the date", {
            description: error instanceof Error ? error.message : undefined,
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="space-y-1">
        <label htmlFor={id} className="block text-xs font-medium text-fg">
          Collection date
        </label>
        <input
          id={id}
          type="date"
          required
          value={value}
          max="9999-12-31"
          onChange={(e) => setValue(e.target.value)}
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm text-fg"
        />
      </div>
      <Button
        size="sm"
        type="submit"
        loading={saving}
        leftIcon={<Check aria-hidden className="size-4" />}
      >
        {submitLabel}
      </Button>
      {onDone ? (
        <Button size="sm" variant="ghost" type="button" onClick={onDone}>
          Cancel
        </Button>
      ) : null}
    </form>
  );
}

/** Warns when the report date was guessed, and lets the user confirm or correct it. */
export function DateEstimateWarning({ report }: { report: LabReport }) {
  if (report.source !== "upload" || report.dateSource !== "estimated") return null;
  return (
    <div role="alert" className="space-y-3 rounded-2xl border border-high/40 bg-high-soft p-4">
      <p className="flex items-start gap-2 text-sm text-fg">
        <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-high" />
        <span>
          <strong className="font-semibold">Date guessed: please confirm.</strong> We couldn&apos;t
          read a clear collection date on this report, so the day you analysed it was used. Trends
          are ordered by this date.
        </span>
      </p>
      <DateForm key={report.id} report={report} submitLabel="Confirm date" />
    </div>
  );
}

/** Report date heading with an inline editor for uploaded reports. */
export function ReportDateHeading({ report }: { report: LabReport }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <DateForm
        key={report.id}
        report={report}
        submitLabel="Save date"
        onDone={() => setEditing(false)}
      />
    );
  }
  return (
    <div className="flex items-center gap-2">
      <h3 className="text-xl font-semibold text-fg">{formatDate(report.date)}</h3>
      {report.dateSource === "estimated" ? (
        <span className="rounded-full bg-high-soft px-2 py-0.5 text-xs font-semibold text-high">
          Date guessed
        </span>
      ) : null}
      {report.source === "upload" ? (
        <Button
          size="icon"
          variant="ghost"
          className="size-8"
          aria-label="Edit report date"
          onClick={() => setEditing(true)}
        >
          <Pencil aria-hidden className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}
