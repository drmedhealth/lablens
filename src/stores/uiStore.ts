import { create } from "zustand";

import type { OrganSystem } from "@/lib/domain/schemas";

export const WORKSPACE_TABS = ["results", "insights", "trends", "export"] as const;
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

export interface UiState {
  settingsOpen: boolean;
  commandOpen: boolean;
  activeTab: WorkspaceTab;
  /** Organ selected in the 3D body or legend; filters the results table. */
  organFilter: OrganSystem | null;
  /** Bumped to ask the upload panel to open its file picker. */
  uploadRequest: number;
  /** Files chosen before an API key existed; analysed once a key is saved. */
  pendingUpload: readonly File[] | null;
  /** The last files sent for analysis, for "Try again" and "Analyse anyway". */
  lastUpload: readonly File[] | null;
  /** The user opened the demo this session (getting-started step 1). */
  demoExplored: boolean;

  openSettings: () => void;
  closeSettings: () => void;
  setCommandOpen: (open: boolean) => void;
  setActiveTab: (tab: WorkspaceTab) => void;
  setOrganFilter: (organ: OrganSystem | null) => void;
  requestUpload: () => void;
  setPendingUpload: (files: readonly File[] | null) => void;
  setLastUpload: (files: readonly File[] | null) => void;
  markDemoExplored: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  settingsOpen: false,
  commandOpen: false,
  activeTab: "results",
  organFilter: null,
  uploadRequest: 0,
  pendingUpload: null,
  lastUpload: null,
  demoExplored: false,

  openSettings: () => set({ settingsOpen: true, commandOpen: false }),
  closeSettings: () => set({ settingsOpen: false }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setOrganFilter: (organ) => set({ organFilter: organ }),
  requestUpload: () => set((s) => ({ uploadRequest: s.uploadRequest + 1, commandOpen: false })),
  setLastUpload: (files) => set({ lastUpload: files }),
  markDemoExplored: () => set({ demoExplored: true }),
  setPendingUpload: (files) => set({ pendingUpload: files && files.length > 0 ? files : null }),
}));
