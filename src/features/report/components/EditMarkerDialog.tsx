"use client";

import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/Field";
import { parseOptionalNumber, type MarkerEdit } from "@/lib/domain/edit";
import { LAB_FLAGS, type LabFlag, type LabMarker } from "@/lib/domain/schemas";
import { useReportStore } from "@/stores/reportStore";

const FLAG_LABELS: Record<LabFlag, string> = {
  low: "Low (L)",
  normal: "Normal",
  high: "High (H)",
  critical_low: "Critically low (LL)",
  critical_high: "Critically high (HH)",
  abnormal: "Abnormal / positive",
};

function MarkerForm({
  reportId,
  marker,
  onDone,
}: {
  reportId: string;
  marker: LabMarker;
  onDone: () => void;
}) {
  const updateMarker = useReportStore((s) => s.updateMarker);
  const [valueText, setValueText] = useState(marker.valueText);
  const [unit, setUnit] = useState(marker.unit ?? "");
  const [low, setLow] = useState(marker.referenceLow?.toString() ?? "");
  const [high, setHigh] = useState(marker.referenceHigh?.toString() ?? "");
  const [flag, setFlag] = useState<LabFlag | "">(marker.flag ?? "");
  const [saving, setSaving] = useState(false);
  const flagId = useId();

  const lowValue = parseOptionalNumber(low);
  const highValue = parseOptionalNumber(high);
  const lowError = lowValue === "invalid" ? "Enter a number or leave blank" : null;
  const highError =
    highValue === "invalid"
      ? "Enter a number or leave blank"
      : typeof lowValue === "number" && typeof highValue === "number" && highValue < lowValue
        ? "Upper bound must not be below the lower bound"
        : null;
  const valueError = valueText.trim() ? null : "A result is required";
  const valid = !lowError && !highError && !valueError;

  return (
    <form
      id={`edit-${marker.id}`}
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        const edit: MarkerEdit = {
          valueText,
          unit,
          referenceLow: lowValue === "invalid" ? null : lowValue,
          referenceHigh: highValue === "invalid" ? null : highValue,
          flag: flag || null,
        };
        setSaving(true);
        try {
          await updateMarker(reportId, marker.id, edit);
          toast.success(`${marker.displayName} updated`, {
            description: "Status recalculated and saved as edited by you.",
          });
          onDone();
        } catch (error) {
          toast.error("Couldn't save the change", {
            description: error instanceof Error ? error.message : undefined,
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Result"
          value={valueText}
          onChange={(e) => setValueText(e.target.value)}
          hint="As printed, e.g. 5.4 or Negative"
          error={valueError}
        />
        <TextField
          label="Unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="e.g. mg/dL"
        />
        <TextField
          label="Range low"
          inputMode="decimal"
          value={low}
          onChange={(e) => setLow(e.target.value)}
          error={lowError}
        />
        <TextField
          label="Range high"
          inputMode="decimal"
          value={high}
          onChange={(e) => setHigh(e.target.value)}
          error={highError}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={flagId} className="block text-sm font-medium text-fg">
          Lab flag
        </label>
        <select
          id={flagId}
          value={flag}
          onChange={(e) => setFlag(e.target.value as LabFlag | "")}
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
        >
          <option value="">None printed</option>
          {LAB_FLAGS.map((f) => (
            <option key={f} value={f}>
              {FLAG_LABELS[f]}
            </option>
          ))}
        </select>
        <p className="text-xs text-fg-muted">
          The range decides the status when there is one; the flag is used otherwise.
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving} disabled={!valid}>
          Save correction
        </Button>
      </div>
    </form>
  );
}

/** Lets the user correct a value, unit, range or flag that the AI misread. */
export function EditMarkerDialog({
  reportId,
  marker,
  onClose,
}: {
  reportId: string;
  marker: LabMarker | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(marker)}
      onClose={onClose}
      title={marker ? `Correct ${marker.displayName}` : "Correct marker"}
      description="Fix anything the AI misread. Check it against your original report."
    >
      {marker ? (
        <MarkerForm key={marker.id} reportId={reportId} marker={marker} onDone={onClose} />
      ) : null}
    </Dialog>
  );
}
