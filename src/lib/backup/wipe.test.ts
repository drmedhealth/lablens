import { describe, expect, it } from "vitest";

import { saveReport, listReports } from "@/lib/db/reports";
import { buildDemoReports } from "@/lib/domain/demo";

import { appStorageKeys, deleteAllLocalData } from "./wipe";

describe("deleteAllLocalData", () => {
  it("removes reports, LabLens storage keys and the theme, but not other sites' keys", async () => {
    await saveReport({ ...buildDemoReports()[0]!, source: "upload" });
    localStorage.setItem("lablens.settings.v1", "{}");
    localStorage.setItem("lablens.apiKeys.v1", "{}");
    localStorage.setItem("theme", "dark");
    localStorage.setItem("unrelated", "keep");

    expect(appStorageKeys(localStorage).sort()).toEqual([
      "lablens.apiKeys.v1",
      "lablens.settings.v1",
      "theme",
    ]);

    await deleteAllLocalData();

    expect(localStorage.getItem("lablens.settings.v1")).toBeNull();
    expect(localStorage.getItem("lablens.apiKeys.v1")).toBeNull();
    expect(localStorage.getItem("theme")).toBeNull();
    expect(localStorage.getItem("unrelated")).toBe("keep");
    expect(await listReports()).toEqual([]);
  });
});
