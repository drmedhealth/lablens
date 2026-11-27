"use client";

import { Download, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import {
  buildBackup,
  parseBackup,
  previewBackup,
  type Backup,
  type ImportMode,
} from "@/lib/backup/backup";
import { deleteAllLocalData } from "@/lib/backup/wipe";
import { toIsoDate } from "@/lib/domain/normalize";
import { downloadText, formatDate } from "@/lib/utils/format";
import { confirmAction } from "@/stores/confirmStore";
import { useReportStore } from "@/stores/reportStore";
import { selectSettingsSnapshot, useSettingsStore } from "@/stores/settingsStore";

function ImportDialog({ backup, onClose }: { backup: Backup | null; onClose: () => void }) {
  const myReports = useReportStore((s) => s.myReports);
  const importReports = useReportStore((s) => s.importReports);
  const applySnapshot = useSettingsStore((s) => s.applySnapshot);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [restoreSettings, setRestoreSettings] = useState(true);
  const [busy, setBusy] = useState(false);
  const name = useId();

  const preview = backup ? previewBackup(backup, myReports) : null;

  const apply = async () => {
    if (!backup) return;
    setBusy(true);
    try {
      await importReports(backup.reports, mode);
      if (restoreSettings && backup.settings) applySnapshot(backup.settings);
      toast.success("Backup imported", {
        description: `${backup.reports.length} report${backup.reports.length === 1 ? "" : "s"} ${
          mode === "replace" ? "now replace your previous reports" : "merged"
        }.`,
      });
      onClose();
    } catch (error) {
      toast.error("Couldn't import the backup", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(backup)}
      onClose={onClose}
      title="Import backup"
      description="Check what will be imported before continuing."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant={mode === "replace" ? "danger" : "primary"}
            loading={busy}
            onClick={() => void apply()}
          >
            {mode === "replace" ? "Replace my reports" : "Import"}
          </Button>
        </>
      }
    >
      {preview ? (
        <div className="space-y-4 text-sm">
          <ul className="space-y-1 text-fg">
            <li>
              <strong>{preview.reportCount}</strong> report{preview.reportCount === 1 ? "" : "s"}
              {preview.firstDate && preview.lastDate
                ? `, ${formatDate(preview.firstDate)} to ${formatDate(preview.lastDate)}`
                : ""}
            </li>
            <li>
              {preview.newReports} new, {preview.updatedReports} already on this device (will be
              updated)
            </li>
            <li>{preview.hasSettings ? "Includes settings (no API keys)" : "No settings"}</li>
          </ul>
          <fieldset className="space-y-2">
            <legend className="font-medium text-fg">How to import</legend>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name={name}
                checked={mode === "merge"}
                onChange={() => setMode("merge")}
                className="mt-1 accent-accent"
              />
              <span>
                <span className="font-medium text-fg">Merge</span>
                <span className="block text-fg-muted">
                  Keep your current reports and add the ones from the backup.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name={name}
                checked={mode === "replace"}
                onChange={() => setMode("replace")}
                className="mt-1 accent-accent"
              />
              <span>
                <span className="font-medium text-fg">Replace</span>
                <span className="block text-fg-muted">
                  Delete the {myReports.length} report{myReports.length === 1 ? "" : "s"} on this
                  device and keep only the backup&apos;s.
                </span>
              </span>
            </label>
          </fieldset>
          {preview.hasSettings ? (
            <label className="flex items-center gap-2 text-fg">
              <input
                type="checkbox"
                checked={restoreSettings}
                onChange={(e) => setRestoreSettings(e.target.checked)}
                className="accent-accent"
              />
              Also restore settings
            </label>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}

/** Backup, restore and "Delete all my data". */
export function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const myCount = useReportStore((s) => s.myReports.length);

  const exportBackup = () => {
    const backup = buildBackup(
      useReportStore.getState().myReports,
      selectSettingsSnapshot(useSettingsStore.getState()),
    );
    downloadText(
      `lablens-backup-${toIsoDate(new Date())}.json`,
      JSON.stringify(backup, null, 2),
      "application/json",
    );
    toast.success("Backup downloaded", {
      description: "It contains your health data, so store it somewhere safe. No API keys.",
    });
  };

  const importFile = async (file: File) => {
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      toast.error("Couldn't read that backup", { description: parsed.error });
      return;
    }
    setPending(parsed.backup);
  };

  const deleteEverything = async () => {
    const confirmed = await confirmAction({
      title: "Delete all my data?",
      description:
        "This permanently deletes every saved report, your settings, your saved API keys, cached app files and the offline service worker from this browser. Export a backup first if you want to keep anything. This can't be undone.",
      confirmLabel: "Delete everything",
      typedConfirmation: "DELETE",
    });
    if (!confirmed) return;
    try {
      await deleteAllLocalData();
      useReportStore.getState().resetAfterWipe();
      toast.success("All LabLens data deleted from this browser");
      // Reload so every store starts from a clean slate.
      setTimeout(() => window.location.reload(), 600);
    } catch (error) {
      toast.error("Couldn't delete everything", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <section aria-labelledby="data-settings" className="space-y-3">
      <h3 id="data-settings" className="text-sm font-semibold text-fg">
        Your data
      </h3>
      <p className="text-xs text-fg-muted">
        Back up your {myCount} saved report{myCount === 1 ? "" : "s"} and settings to a JSON file
        (API keys are never included), or restore one on any device.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Download aria-hidden className="size-4" />}
          onClick={exportBackup}
        >
          Export backup
        </Button>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Upload aria-hidden className="size-4" />}
          onClick={() => fileRef.current?.click()}
        >
          Import backup
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a LabLens backup file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file);
          }}
        />
      </div>
      <Button
        size="sm"
        variant="danger"
        leftIcon={<Trash2 aria-hidden className="size-4" />}
        onClick={() => void deleteEverything()}
      >
        Delete all my data
      </Button>
      <ImportDialog
        key={pending ? pending.exportedAt + pending.reports.length : "closed"}
        backup={pending}
        onClose={() => setPending(null)}
      />
    </section>
  );
}
