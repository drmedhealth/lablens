import { LabReportSchema, type LabReport } from "@/lib/domain/schemas";

import { STORES, withStore } from "./database";

/** All saved reports, newest collection date first. Invalid rows are skipped. */
export async function listReports(): Promise<LabReport[]> {
  const rows = await withStore<unknown[]>(STORES.reports, "readonly", (os) => os.getAll());
  return rows
    .map((row) => LabReportSchema.safeParse(row))
    .filter((result) => result.success)
    .map((result) => result.data)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function saveReport(report: LabReport): Promise<void> {
  await withStore(STORES.reports, "readwrite", (os) => os.put(LabReportSchema.parse(report)));
}

export async function deleteReport(id: string): Promise<void> {
  await withStore(STORES.reports, "readwrite", (os) => os.delete(id));
}

export async function clearReports(): Promise<void> {
  await withStore(STORES.reports, "readwrite", (os) => os.clear());
}
