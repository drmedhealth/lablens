import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_PROVIDER, PROVIDER_META, defaultProviderConfig } from "@/lib/ai/registry";
import {
  clearAllApiKeys,
  isSecureStorageAvailable,
  listStoredProviders,
  removeApiKey,
  saveApiKey,
} from "@/lib/crypto/keyStore";
import {
  PROVIDER_IDS,
  ProviderConfigSchema,
  ProviderIdSchema,
  SceneQualitySchema,
  type ProviderConfig,
  type ProviderId,
  type SceneQuality,
} from "@/lib/domain/schemas";
import { z } from "zod";

type ProviderConfigs = Record<ProviderId, ProviderConfig>;

function defaultConfigs(): ProviderConfigs {
  return Object.fromEntries(
    PROVIDER_IDS.map((id) => [id, defaultProviderConfig(id)]),
  ) as ProviderConfigs;
}

/** Non-secret settings, persisted in localStorage. API keys live in the encrypted key store. */
const PersistedSettingsSchema = z.object({
  activeProvider: ProviderIdSchema,
  providers: z.partialRecord(ProviderIdSchema, ProviderConfigSchema),
  redactPII: z.boolean(),
  sceneQuality: SceneQualitySchema,
});
type PersistedSettings = z.infer<typeof PersistedSettingsSchema>;

export interface SettingsState {
  activeProvider: ProviderId;
  providers: ProviderConfigs;
  redactPII: boolean;
  sceneQuality: SceneQuality;
  /** Which providers have an encrypted key stored (runtime only). */
  storedKeys: Partial<Record<ProviderId, true>>;
  keysLoaded: boolean;

  setActiveProvider: (id: ProviderId) => void;
  updateProviderConfig: (id: ProviderId, patch: Partial<ProviderConfig>) => void;
  resetProviderConfig: (id: ProviderId) => void;
  setRedactPII: (value: boolean) => void;
  setSceneQuality: (value: SceneQuality) => void;
  refreshStoredKeys: () => void;
  storeKey: (id: ProviderId, key: string) => Promise<void>;
  forgetKey: (id: ProviderId) => Promise<void>;
  clearAllKeys: () => Promise<void>;
}

function readStoredKeys(): Partial<Record<ProviderId, true>> {
  if (!isSecureStorageAvailable()) return {};
  return Object.fromEntries(listStoredProviders().map((id) => [id, true]));
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      activeProvider: DEFAULT_PROVIDER,
      providers: defaultConfigs(),
      redactPII: true,
      sceneQuality: "auto",
      storedKeys: {},
      keysLoaded: false,

      setActiveProvider: (id) => set({ activeProvider: id }),
      updateProviderConfig: (id, patch) =>
        set((state) => ({
          providers: { ...state.providers, [id]: { ...state.providers[id], ...patch } },
        })),
      resetProviderConfig: (id) =>
        set((state) => ({ providers: { ...state.providers, [id]: defaultProviderConfig(id) } })),
      setRedactPII: (value) => set({ redactPII: value }),
      setSceneQuality: (value) => set({ sceneQuality: value }),

      refreshStoredKeys: () => set({ storedKeys: readStoredKeys(), keysLoaded: true }),
      storeKey: async (id, key) => {
        await saveApiKey(id, key);
        get().refreshStoredKeys();
      },
      forgetKey: async (id) => {
        await removeApiKey(id);
        get().refreshStoredKeys();
      },
      clearAllKeys: async () => {
        await clearAllApiKeys();
        get().refreshStoredKeys();
      },
    }),
    {
      name: "lablens.settings.v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state): PersistedSettings => ({
        activeProvider: state.activeProvider,
        providers: state.providers,
        redactPII: state.redactPII,
        sceneQuality: state.sceneQuality,
      }),
      merge: (persisted, current) => {
        const parsed = PersistedSettingsSchema.safeParse(persisted);
        if (!parsed.success) return current;
        return {
          ...current,
          ...parsed.data,
          providers: { ...current.providers, ...parsed.data.providers },
        };
      },
    },
  ),
);

/** True when the active provider can be called (has a key, or needs none). */
export function selectIsProviderReady(state: SettingsState): boolean {
  return (
    !PROVIDER_META[state.activeProvider].requiresKey ||
    Boolean(state.storedKeys[state.activeProvider])
  );
}
