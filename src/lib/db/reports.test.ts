import { beforeEach, describe, expect, it } from "vitest";

import { buildDemoReports } from "@/lib/domain/demo";

import { STORES, withStore } from "./database";
import { clearReports, deleteReport, listReports, saveReport } from "./reports";

const [a, b, c] = buildDemoReports();

beforeEach(async () => {
  await clearReports();
});

describe("reports store", () => {
  it("saves and lists reports newest first", async () => {
    await saveReport({ ...c!, source: "upload" });
    await saveReport({ ...a!, source: "upload" });
    await saveReport({ ...b!, source: "upload" });
    const reports = await listReports();
    expect(reports.map((r) => r.date)).toEqual(["2026-10-14", "2026-04-10", "2025-10-02"]);
  });

  it("deletes a single report", async () => {
    await saveReport(a!);
    await saveReport(b!);
    await deleteReport(a!.id);
    expect((await listReports()).map((r) => r.id)).toEqual([b!.id]);
  });

  it("skips rows that no longer match the schema", async () => {
    await saveReport(a!);
    await withStore(STORES.reports, "readwrite", (os) => os.put({ id: "broken", date: "nope" }));
    expect((await listReports()).map((r) => r.id)).toEqual([a!.id]);
  });

  it("rejects invalid reports on save", async () => {
    await expect(saveReport({ ...a!, date: "14/10/2026" })).rejects.toThrow();
  });
});
