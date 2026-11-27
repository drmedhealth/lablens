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

  openSettings: () => void;
  closeSettings: () => void;
  setCommandOpen: (open: boolean) => void;
  setActiveTab: (tab: WorkspaceTab) => void;
  setOrganFilter: (organ: OrganSystem | null) => void;
  requestUpload: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  settingsOpen: false,
  commandOpen: false,
  activeTab: "results",
  organFilter: null,
  uploadRequest: 0,

  openSettings: () => set({ settingsOpen: true, commandOpen: false }),
  closeSettings: () => set({ settingsOpen: false }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setOrganFilter: (organ) => set({ organFilter: organ }),
  requestUpload: () => set((s) => ({ uploadRequest: s.uploadRequest + 1, commandOpen: false })),
}));
