import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildDemoReports } from "@/lib/domain/demo";

/** A promise that never settles on its own and rejects with AbortError when aborted. */
function untilAborted(signal?: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal?.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    );
  });
}

const signals = vi.hoisted(() => ({
  extract: null as AbortSignal | null,
  insights: null as AbortSignal | null,
}));

vi.mock("@/lib/crypto/keyStore", () => ({
  loadApiKey: vi.fn(async () => "test-key"),
  saveApiKey: vi.fn(),
  removeApiKey: vi.fn(),
  clearAllApiKeys: vi.fn(),
  listStoredProviders: vi.fn(() => []),
  isSecureStorageAvailable: vi.fn(() => true),
}));

vi.mock("@/lib/ai", () => ({
  createProvider: vi.fn(async () => ({
    id: "anthropic",
    model: "m",
    capabilities: { pdf: true, images: true },
  })),
}));

vi.mock("@/features/analysis/lib/prepare", () => ({
  prepareUpload: vi.fn(async (files: File[]) => ({
    fileName: files[0]?.name ?? "x",
    content: { kind: "text", text: "report" },
    redactedCount: 0,
    notices: [],
    fingerprint: "fp",
  })),
}));

vi.mock("@/features/analysis/lib/pipeline", () => ({
  extractReport: vi.fn((_p: unknown, _u: unknown, signal?: AbortSignal) => {
    signals.extract = signal ?? null;
    return untilAborted(signal);
  }),
  generateInsights: vi.fn((_p: unknown, _m: unknown, signal?: AbortSignal) => {
    signals.insights = signal ?? null;
    return untilAborted(signal);
  }),
}));

const { useReportStore } = await import("./reportStore");

const file = () => new File(["%PDF-1.4"], "report.pdf", { type: "application/pdf" });
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  signals.extract = null;
  signals.insights = null;
  useReportStore.setState({
    mode: "demo",
    demoReports: buildDemoReports(),
    activeId: buildDemoReports()[0]!.id,
  });
  useReportStore.getState().cancelAnalysis();
  useReportStore.getState().cancelInsights();
});

describe("reportStore cancellation", () => {
  it("cancelling an upload leaves a running explanation job alone", async () => {
    const store = useReportStore.getState();
    void store.generateAIInsights();
    void store.analyzeFile(file());
    await flush();
    await flush();
    expect(signals.insights).not.toBeNull();
    expect(signals.extract).not.toBeNull();

    useReportStore.getState().cancelAnalysis();
    await flush();
    expect(signals.extract?.aborted).toBe(true);
    expect(signals.insights?.aborted).toBe(false);
    expect(useReportStore.getState().insightsJob.status).toBe("running");
    expect(useReportStore.getState().analysis.phase).toBe("idle");
  });

  it("cancelling explanations leaves a running upload alone", async () => {
    const store = useReportStore.getState();
    void store.analyzeFile(file());
    void store.generateAIInsights();
    await flush();
    await flush();

    useReportStore.getState().cancelInsights();
    await flush();
    expect(signals.insights?.aborted).toBe(true);
    expect(signals.extract?.aborted).toBe(false);
    expect(useReportStore.getState().analysis.phase).toBe("extracting");
    expect(useReportStore.getState().insightsJob.status).toBe("idle");
  });

  it("a new upload does not abort explanations", async () => {
    const store = useReportStore.getState();
    void store.generateAIInsights();
    void store.analyzeFile(file());
    await flush();
    const firstInsights = signals.insights;
    void useReportStore.getState().analyzeFile(file());
    await flush();
    expect(firstInsights?.aborted).toBe(false);
  });
});

describe("reportStore corrections", () => {
  it("persists a corrected marker and a confirmed date", async () => {
    const { listReports, saveReport } = await import("@/lib/db/reports");
    const demo = buildDemoReports()[0]!;
    const upload = {
      ...demo,
      id: "u1",
      source: "upload" as const,
      dateSource: "estimated" as const,
    };
    await saveReport(upload);
    useReportStore.setState({ myReports: [upload], mode: "mine", activeId: "u1" });

    const alt = upload.markers.find((m) => m.key === "alt")!;
    await useReportStore.getState().updateMarker("u1", alt.id, {
      valueText: "20",
      unit: "U/L",
      referenceLow: 7,
      referenceHigh: 56,
      flag: null,
    });
    await useReportStore.getState().setReportDate("u1", "2025-01-02");

    const saved = (await listReports()).find((r) => r.id === "u1")!;
    expect(saved).toMatchObject({ date: "2025-01-02", dateSource: "user" });
    expect(saved.markers.find((m) => m.id === alt.id)).toMatchObject({
      value: 20,
      status: "normal",
      userEdited: true,
    });
    await expect(useReportStore.getState().setReportDate("u1", "2025-02-30")).rejects.toThrow();
  });
});

describe("reportStore duplicate uploads", () => {
  it("offers to skip a file that was already analysed, before calling the provider", async () => {
    const { hashFiles } = await import("@/features/analysis/lib/files");
    const { extractReport } = await import("@/features/analysis/lib/pipeline");
    const f = file();
    const demo = buildDemoReports()[0]!;
    const existing = {
      ...demo,
      id: "e1",
      source: "upload" as const,
      sourceHash: await hashFiles([f]),
    };
    useReportStore.setState({ myReports: [existing], mode: "mine", activeId: "e1" });
    vi.mocked(extractReport).mockClear();

    const result = await useReportStore.getState().analyzeFile(f);
    expect(result).toBeNull();
    expect(useReportStore.getState().analysis).toMatchObject({
      phase: "duplicate",
      duplicate: { existingId: "e1", reason: "file" },
    });
    expect(extractReport).not.toHaveBeenCalled();

    useReportStore.getState().openExistingDuplicate();
    expect(useReportStore.getState()).toMatchObject({
      activeId: "e1",
      analysis: { phase: "idle" },
    });
  });
});

describe("reportStore import and undo", () => {
  it("merges or replaces imported reports and restores a deleted one", async () => {
    const { clearReports } = await import("@/lib/db/reports");
    await clearReports();
    const [a, b, c] = buildDemoReports().map((r) => ({ ...r, source: "upload" as const }));
    useReportStore.setState({ myReports: [] });

    await useReportStore.getState().importReports([a!, b!], "merge");
    expect(
      useReportStore
        .getState()
        .myReports.map((r) => r.id)
        .sort(),
    ).toEqual([a!.id, b!.id].sort());
    await useReportStore.getState().importReports([c!], "replace");
    expect(useReportStore.getState().myReports.map((r) => r.id)).toEqual([c!.id]);

    await useReportStore.getState().deleteReport(c!.id);
    expect(useReportStore.getState().myReports).toEqual([]);
    await useReportStore.getState().restoreReport(c!);
    expect(useReportStore.getState().myReports.map((r) => r.id)).toEqual([c!.id]);
  });
});
