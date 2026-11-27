import { z } from "zod";

import { LabReportSchema, type LabReport } from "@/lib/domain/schemas";
import { SettingsSnapshotSchema, type SettingsSnapshot } from "@/lib/domain/settings";

/**
 * Versioned backup of everything LabLens stores, except API keys.
 *
 * Version history:
 * - 1: { app, version: 1, exportedAt, reports, settings }
 * Older shapes are migrated in `migrateBackup`; a bare array of reports (an
 * early manual export format) is accepted as version 0.
 */
export const BACKUP_VERSION = 1;
export const BACKUP_APP = "lablens";

export const BackupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  reports: z.array(LabReportSchema),
  settings: SettingsSnapshotSchema.nullable(),
});
export type Backup = z.infer<typeof BackupSchema>;

export function buildBackup(
  reports: readonly LabReport[],
  settings: SettingsSnapshot | null,
  now = new Date(),
): Backup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    // Only the user's own reports are backed up; demo data ships with the app.
    reports: reports.filter((r) => r.source === "upload"),
    settings,
  };
}

/** Upgrades an older backup shape to the current version. */
export function migrateBackup(raw: unknown): unknown {
  if (Array.isArray(raw)) {
    return { app: BACKUP_APP, version: 1, exportedAt: "", reports: raw, settings: null };
  }
  if (raw && typeof raw === "object" && "version" in raw) {
    const version = (raw as { version: unknown }).version;
    if (typeof version === "number" && version > BACKUP_VERSION) {
      throw new Error(
        `This backup was made by a newer LabLens (format ${version}). Update LabLens and try again.`,
      );
    }
  }
  return raw;
}

/** Defensive: strips anything that looks like a secret, whatever the source file contains. */
function withoutSecrets(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const { apiKeys: _apiKeys, keys: _keys, ...rest } = raw as Record<string, unknown>;
  return rest;
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; error: string };

/** Parses and validates a backup file's text, migrating older versions. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Choose a LabLens backup file." };
  }
  try {
    const result = BackupSchema.safeParse(withoutSecrets(migrateBackup(raw)));
    if (!result.success) {
      const issue = result.error.issues[0];
      const where = issue?.path.join(".") || "file";
      return {
        ok: false,
        error: `That isn't a valid LabLens backup (${where}: ${issue?.message ?? "invalid"}).`,
      };
    }
    // Every imported report counts as the user's own.
    const reports = result.data.reports.map((r) => ({ ...r, source: "upload" as const }));
    return { ok: true, backup: { ...result.data, reports } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Invalid backup." };
  }
}

export type ImportMode = "merge" | "replace";

export interface BackupPreview {
  reportCount: number;
  newReports: number;
  updatedReports: number;
  firstDate: string | null;
  lastDate: string | null;
  hasSettings: boolean;
}

export function previewBackup(backup: Backup, existing: readonly LabReport[]): BackupPreview {
  const ids = new Set(existing.map((r) => r.id));
  const dates = backup.reports.map((r) => r.date).sort();
  const updated = backup.reports.filter((r) => ids.has(r.id)).length;
  return {
    reportCount: backup.reports.length,
    newReports: backup.reports.length - updated,
    updatedReports: updated,
    firstDate: dates[0] ?? null,
    lastDate: dates.at(-1) ?? null,
    hasSettings: backup.settings !== null,
  };
}

/**
 * The reports to keep after an import. "merge" keeps existing reports and adds
 * or updates (by id) those in the backup; "replace" keeps only the backup's.
 */
export function mergeReports(
  existing: readonly LabReport[],
  incoming: readonly LabReport[],
  mode: ImportMode,
): LabReport[] {
  if (mode === "replace") return [...incoming];
  const byId = new Map(existing.map((r) => [r.id, r]));
  for (const report of incoming) byId.set(report.id, report);
  return [...byId.values()];
}
