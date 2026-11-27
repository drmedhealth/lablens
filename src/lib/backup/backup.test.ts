import { describe, expect, it } from "vitest";

import { buildDemoReports } from "@/lib/domain/demo";
import { SettingsSnapshotSchema } from "@/lib/domain/settings";

import { buildBackup, mergeReports, parseBackup, previewBackup } from "./backup";

const [a, b, c] = buildDemoReports().map((r) => ({ ...r, source: "upload" as const }));
const settings = SettingsSnapshotSchema.parse({
  activeProvider: "openai",
  providers: { openai: { model: "gpt-x", baseUrl: null } },
  redactPII: false,
  sceneQuality: "low",
});

describe("backup", () => {
  it("round-trips reports and settings, and never includes API keys", () => {
    const backup = buildBackup([a!, b!], settings, new Date("2026-01-02T00:00:00Z"));
    const text = JSON.stringify(backup);
    expect(text).not.toMatch(/apiKey|sk-/);
    const parsed = parseBackup(text);
    expect(parsed.ok && parsed.backup.reports.map((r) => r.id)).toEqual([a!.id, b!.id]);
    expect(parsed.ok && parsed.backup.settings?.activeProvider).toBe("openai");
  });

  it("leaves demo reports out", () => {
    const demo = buildDemoReports()[0]!;
    expect(buildBackup([demo, a!], null).reports).toHaveLength(1);
  });

  it("migrates older settings without the newer fields", () => {
    const { explanationLanguage: _lang, profile: _profile, ...legacy } = settings;
    const parsed = parseBackup(JSON.stringify({ ...buildBackup([a!], null), settings: legacy }));
    expect(parsed.ok && parsed.backup.settings?.explanationLanguage).toBe("en");
  });

  it("accepts a bare array of reports (version 0)", () => {
    const parsed = parseBackup(JSON.stringify([a, b]));
    expect(parsed.ok && parsed.backup.reports).toHaveLength(2);
  });

  it("strips secrets even if a file contains them", () => {
    const tampered = { ...buildBackup([a!], null), apiKeys: { anthropic: "sk-ant-secret" } };
    const parsed = parseBackup(JSON.stringify(tampered));
    expect(parsed.ok).toBe(true);
    expect(JSON.stringify(parsed)).not.toContain("sk-ant-secret");
  });

  it("rejects invalid JSON, other files and newer versions with clear messages", () => {
    expect(parseBackup("not json")).toMatchObject({ ok: false, error: /valid JSON/ });
    expect(parseBackup(JSON.stringify({ hello: 1 }))).toMatchObject({ ok: false });
    expect(parseBackup(JSON.stringify({ ...buildBackup([], null), version: 99 }))).toMatchObject({
      ok: false,
      error: /newer LabLens/,
    });
    const broken = { ...buildBackup([a!], null), reports: [{ ...a!, date: "nope" }] };
    expect(parseBackup(JSON.stringify(broken))).toMatchObject({ ok: false, error: /reports/ });
  });

  it("previews and merges or replaces", () => {
    const backup = buildBackup([b!, c!], null);
    expect(previewBackup(backup, [a!, b!])).toMatchObject({
      reportCount: 2,
      newReports: 1,
      updatedReports: 1,
      hasSettings: false,
    });
    expect(
      mergeReports([a!, b!], backup.reports, "merge")
        .map((r) => r.id)
        .sort(),
    ).toEqual([a!.id, b!.id, c!.id].sort());
    expect(mergeReports([a!], backup.reports, "replace").map((r) => r.id)).toEqual([b!.id, c!.id]);
  });
});
