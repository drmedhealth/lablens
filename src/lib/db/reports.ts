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

/** Saves many reports in one transaction (backup import). */
export async function saveReports(reports: readonly LabReport[]): Promise<void> {
  const valid = reports.map((r) => LabReportSchema.parse(r));
  if (valid.length === 0) return;
  await withStore(STORES.reports, "readwrite", (os) => {
    // The transaction commits only after every put; the last request is returned.
    const requests = valid.map((report) => os.put(report));
    return requests[requests.length - 1] as IDBRequest<IDBValidKey>;
  });
}

export async function clearReports(): Promise<void> {
  await withStore(STORES.reports, "readwrite", (os) => os.clear());
}
