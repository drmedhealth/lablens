import { create } from "zustand";

import { prepareUpload } from "@/features/analysis/lib/prepare";
import { extractReport, generateInsights } from "@/features/analysis/lib/pipeline";
import { createProvider } from "@/lib/ai";
import { isAbortError, missingKeyError, toErrorInfo, type ErrorInfo } from "@/lib/ai/errors";
import { PROVIDER_META } from "@/lib/ai/registry";
import type { LLMProvider } from "@/lib/ai/types";
import { loadApiKey } from "@/lib/crypto/keyStore";
import * as reportDb from "@/lib/db/reports";
import { buildDemoReports } from "@/lib/domain/demo";
import { applyMarkerEdit, type MarkerEdit } from "@/lib/domain/edit";
import { buildReferenceInsights } from "@/lib/domain/insights";
import { isRealIsoDate } from "@/lib/domain/normalize";
import type { LabReport } from "@/lib/domain/schemas";

import { useSettingsStore } from "./settingsStore";

export type ReportMode = "demo" | "mine";
export type AnalysisPhase = "idle" | "preparing" | "extracting" | "saving" | "done" | "error";

export interface AnalysisState {
  phase: AnalysisPhase;
  fileName: string | null;
  notices: string[];
  redactedCount: number;
  error: ErrorInfo | null;
}

export interface InsightsJob {
  status: "idle" | "running" | "error";
  reportId: string | null;
  overviewDraft: string;
  error: ErrorInfo | null;
}

export interface ReportState {
  mode: ReportMode;
  demoReports: LabReport[];
  myReports: LabReport[];
  hydrated: boolean;
  storageError: string | null;
  activeId: string | null;
  analysis: AnalysisState;
  insightsJob: InsightsJob;

  hydrate: () => Promise<void>;
  setMode: (mode: ReportMode) => void;
  selectReport: (id: string) => void;
  analyzeFile: (file: File) => Promise<LabReport | null>;
  generateAIInsights: () => Promise<void>;
  /** Cancels only the upload analysis; a running explanation job is untouched. */
  cancelAnalysis: () => void;
  /** Cancels only the explanation job; a running upload analysis is untouched. */
  cancelInsights: () => void;
  resetAnalysis: () => void;
  /** Sets (or confirms) a report's collection date; marks it as user-provided. */
  setReportDate: (id: string, date: string) => Promise<void>;
  /** Corrects one marker by hand; status is recomputed and the change persisted. */
  updateMarker: (reportId: string, markerId: string, edit: MarkerEdit) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  clearMyReports: () => Promise<void>;
}

const IDLE_ANALYSIS: AnalysisState = {
  phase: "idle",
  fileName: null,
  notices: [],
  redactedCount: 0,
  error: null,
};
const IDLE_INSIGHTS: InsightsJob = {
  status: "idle",
  reportId: null,
  overviewDraft: "",
  error: null,
};

let analysisController: AbortController | null = null;
let insightsController: AbortController | null = null;

/** Builds the adapter for the provider chosen in Settings, decrypting its key locally. */
async function resolveActiveProvider(): Promise<LLMProvider> {
  const { activeProvider, providers } = useSettingsStore.getState();
  const config = providers[activeProvider];
  const apiKey = await loadApiKey(activeProvider);
  if (PROVIDER_META[activeProvider].requiresKey && !apiKey) throw missingKeyError(activeProvider);
  return createProvider({
    id: activeProvider,
    apiKey,
    model: config.model,
    baseUrl: config.baseUrl,
  });
}

const demoReports = buildDemoReports();

const byNewest = (a: LabReport, b: LabReport) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

/** Rebuilds offline explanations after an edit; AI explanations are kept as generated. */
function refreshReferenceInsights(report: LabReport): LabReport {
  if (report.insights && report.insights.source !== "reference") return report;
  return { ...report, insights: buildReferenceInsights(report.markers) };
}

export const useReportStore = create<ReportState>()((set, get) => ({
  mode: "demo",
  demoReports,
  myReports: [],
  hydrated: false,
  storageError: null,
  activeId: demoReports[0]?.id ?? null,
  analysis: IDLE_ANALYSIS,
  insightsJob: IDLE_INSIGHTS,

  hydrate: async () => {
    try {
      const myReports = await reportDb.listReports();
      set((state) => {
        const switchToMine = myReports.length > 0 && state.mode === "demo";
        return {
          myReports,
          hydrated: true,
          ...(switchToMine ? { mode: "mine" as const, activeId: myReports[0]?.id ?? null } : {}),
        };
      });
    } catch (error) {
      set({
        hydrated: true,
        storageError: error instanceof Error ? error.message : "Storage unavailable",
      });
    }
  },

  setMode: (mode) => {
    const list = mode === "demo" ? get().demoReports : get().myReports;
    set({ mode, activeId: list[0]?.id ?? null });
  },

  selectReport: (id) => set({ activeId: id }),

  analyzeFile: async (file) => {
    get().cancelAnalysis();
    const controller = new AbortController();
    analysisController = controller;
    const { signal } = controller;
    set({ analysis: { ...IDLE_ANALYSIS, phase: "preparing", fileName: file.name } });

    try {
      const provider = await resolveActiveProvider();
      const upload = await prepareUpload(file, {
        redact: useSettingsStore.getState().redactPII,
        providerSupportsPdf: provider.capabilities.pdf,
      });
      if (signal.aborted) return null;
      set((s) => ({
        analysis: {
          ...s.analysis,
          phase: "extracting",
          notices: upload.notices,
          redactedCount: upload.redactedCount,
        },
      }));

      const extracted = await extractReport(provider, upload, signal);
      // Cancelled after the reply arrived: honour the cancel and don't save.
      if (signal.aborted) return null;
      const report: LabReport = {
        ...extracted,
        insights: buildReferenceInsights(extracted.markers),
      };

      set((s) => ({ analysis: { ...s.analysis, phase: "saving" } }));
      await reportDb.saveReport(report);
      const myReports = await reportDb.listReports();
      set((s) => ({
        myReports,
        mode: "mine",
        activeId: report.id,
        analysis: { ...s.analysis, phase: "done" },
      }));
      return report;
    } catch (error) {
      // A newer analysis may already be running; never clobber its state.
      const superseded = analysisController !== controller;
      if (isAbortError(error) || signal.aborted) {
        if (!superseded) set({ analysis: IDLE_ANALYSIS });
        return null;
      }
      if (superseded) return null;
      set((s) => ({ analysis: { ...s.analysis, phase: "error", error: toErrorInfo(error) } }));
      return null;
    } finally {
      if (analysisController === controller) analysisController = null;
    }
  },

  generateAIInsights: async () => {
    const state = get();
    const list = state.mode === "demo" ? state.demoReports : state.myReports;
    const report = list.find((r) => r.id === state.activeId);
    if (!report) return;

    insightsController?.abort();
    const controller = new AbortController();
    insightsController = controller;
    set({ insightsJob: { ...IDLE_INSIGHTS, status: "running", reportId: report.id } });

    try {
      const provider = await resolveActiveProvider();
      const isCurrent = () => insightsController === controller && !controller.signal.aborted;
      const insights = await generateInsights(provider, report.markers, controller.signal, {
        onOverviewDelta: (text) => {
          if (isCurrent()) set((s) => ({ insightsJob: { ...s.insightsJob, overviewDraft: text } }));
        },
      });
      if (!isCurrent()) return;
      const updated: LabReport = { ...report, insights };
      if (report.source === "upload") {
        // The report may have been deleted while explanations were generating.
        if (!get().myReports.some((r) => r.id === report.id)) {
          set({ insightsJob: IDLE_INSIGHTS });
          return;
        }
        await reportDb.saveReport(updated);
      }
      const replace = (reports: LabReport[]) =>
        reports.map((r) => (r.id === updated.id ? updated : r));
      set((s) => ({
        demoReports: report.source === "demo" ? replace(s.demoReports) : s.demoReports,
        myReports: report.source === "upload" ? replace(s.myReports) : s.myReports,
        insightsJob: IDLE_INSIGHTS,
      }));
    } catch (error) {
      controller.abort();
      // A newer job may already be running; never clobber its state.
      if (insightsController !== controller) return;
      if (isAbortError(error)) {
        set({ insightsJob: IDLE_INSIGHTS });
        return;
      }
      set((s) => ({
        insightsJob: { ...s.insightsJob, status: "error", error: toErrorInfo(error) },
      }));
    } finally {
      if (insightsController === controller) insightsController = null;
    }
  },

  cancelAnalysis: () => {
    analysisController?.abort();
    analysisController = null;
    set((s) => ({ analysis: s.analysis.phase === "error" ? s.analysis : IDLE_ANALYSIS }));
  },

  cancelInsights: () => {
    insightsController?.abort();
    insightsController = null;
    set({ insightsJob: IDLE_INSIGHTS });
  },

  resetAnalysis: () => set({ analysis: IDLE_ANALYSIS }),

  setReportDate: async (id, date) => {
    if (!isRealIsoDate(date)) throw new Error("Enter a valid date.");
    await replaceReport(id, (report) => ({ ...report, date, dateSource: "user" }));
  },

  updateMarker: async (reportId, markerId, edit) => {
    await replaceReport(reportId, (report) =>
      refreshReferenceInsights({
        ...report,
        markers: report.markers.map((m) => (m.id === markerId ? applyMarkerEdit(m, edit) : m)),
      }),
    );
  },

  deleteReport: async (id) => {
    await reportDb.deleteReport(id);
    const myReports = get().myReports.filter((r) => r.id !== id);
    set((s) => ({
      myReports,
      activeId: s.activeId === id ? (myReports[0]?.id ?? null) : s.activeId,
    }));
    if (myReports.length === 0 && get().mode === "mine") get().setMode("demo");
  },

  clearMyReports: async () => {
    await reportDb.clearReports();
    set({ myReports: [] });
    if (get().mode === "mine") get().setMode("demo");
  },
}));

/** Applies `change` to a report, persists uploads, and keeps lists sorted by date. */
async function replaceReport(id: string, change: (report: LabReport) => LabReport): Promise<void> {
  const state = useReportStore.getState();
  const current = [...state.myReports, ...state.demoReports].find((r) => r.id === id);
  if (!current) return;
  const updated = change(current);
  if (updated.source === "upload") await reportDb.saveReport(updated);
  const swap = (list: LabReport[]) => list.map((r) => (r.id === id ? updated : r)).sort(byNewest);
  useReportStore.setState((s) => ({
    myReports: updated.source === "upload" ? swap(s.myReports) : s.myReports,
    demoReports: updated.source === "demo" ? swap(s.demoReports) : s.demoReports,
  }));
}

export function selectVisibleReports(state: ReportState): LabReport[] {
  return state.mode === "demo" ? state.demoReports : state.myReports;
}

export function selectActiveReport(state: ReportState): LabReport | null {
  return selectVisibleReports(state).find((r) => r.id === state.activeId) ?? null;
}
