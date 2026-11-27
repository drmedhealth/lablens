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
  type ProviderConfig,
  type ProviderId,
  type SceneQuality,
} from "@/lib/domain/schemas";
import {
  EMPTY_PROFILE,
  SettingsSnapshotSchema,
  type LanguageCode,
  type Profile,
  type SettingsSnapshot,
  type UnitSystem,
} from "@/lib/domain/settings";
import {
  browserLocale,
  resolveMeasurementSystem,
  type MeasurementSystem,
} from "@/lib/domain/measurements";

type ProviderConfigs = Record<ProviderId, ProviderConfig>;

function defaultConfigs(): ProviderConfigs {
  return Object.fromEntries(
    PROVIDER_IDS.map((id) => [id, defaultProviderConfig(id)]),
  ) as ProviderConfigs;
}

export const SETTINGS_STORAGE_KEY = "lablens.settings.v1";

export interface SettingsState {
  activeProvider: ProviderId;
  providers: ProviderConfigs;
  redactPII: boolean;
  sceneQuality: SceneQuality;
  explanationLanguage: LanguageCode;
  unitSystem: UnitSystem;
  profile: Profile;
  guideDismissed: boolean;
  /** Saved body-measurement units; null means "use the browser locale default". */
  measurementSystem: MeasurementSystem | null;
  /** Which providers have an encrypted key stored (runtime only). */
  storedKeys: Partial<Record<ProviderId, true>>;
  keysLoaded: boolean;

  setActiveProvider: (id: ProviderId) => void;
  updateProviderConfig: (id: ProviderId, patch: Partial<ProviderConfig>) => void;
  resetProviderConfig: (id: ProviderId) => void;
  setRedactPII: (value: boolean) => void;
  setSceneQuality: (value: SceneQuality) => void;
  setExplanationLanguage: (value: LanguageCode) => void;
  setUnitSystem: (value: UnitSystem) => void;
  setProfile: (value: Profile) => void;
  setGuideDismissed: (value: boolean) => void;
  setMeasurementSystem: (value: MeasurementSystem) => void;
  /** Replaces every non-secret setting (used by backup restore). */
  applySnapshot: (snapshot: SettingsSnapshot) => void;
  refreshStoredKeys: () => void;
  storeKey: (id: ProviderId, key: string) => Promise<void>;
  forgetKey: (id: ProviderId) => Promise<void>;
  clearAllKeys: () => Promise<void>;
}

function readStoredKeys(): Partial<Record<ProviderId, true>> {
  if (!isSecureStorageAvailable()) return {};
  return Object.fromEntries(listStoredProviders().map((id) => [id, true]));
}

/** The non-secret settings, exactly as persisted and backed up. Never contains keys. */
export function selectSettingsSnapshot(state: SettingsState): SettingsSnapshot {
  return {
    activeProvider: state.activeProvider,
    providers: state.providers,
    redactPII: state.redactPII,
    sceneQuality: state.sceneQuality,
    explanationLanguage: state.explanationLanguage,
    unitSystem: state.unitSystem,
    profile: state.profile,
    guideDismissed: state.guideDismissed,
    measurementSystem: state.measurementSystem,
  };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      activeProvider: DEFAULT_PROVIDER,
      providers: defaultConfigs(),
      redactPII: true,
      sceneQuality: "auto",
      explanationLanguage: "en",
      unitSystem: "reported",
      profile: EMPTY_PROFILE,
      guideDismissed: false,
      measurementSystem: null,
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
      setExplanationLanguage: (value) => set({ explanationLanguage: value }),
      setUnitSystem: (value) => set({ unitSystem: value }),
      setProfile: (value) => set({ profile: value }),
      setGuideDismissed: (value) => set({ guideDismissed: value }),
      setMeasurementSystem: (value) => set({ measurementSystem: value }),
      applySnapshot: (snapshot) =>
        set((state) => ({
          ...snapshot,
          providers: { ...defaultConfigs(), ...state.providers, ...snapshot.providers },
        })),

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
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state): SettingsSnapshot => selectSettingsSnapshot(state),
      merge: (persisted, current) => {
        const parsed = SettingsSnapshotSchema.safeParse(persisted);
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

/** The effective body-measurement units: the saved choice, else the browser locale default. */
export function selectMeasurementSystem(state: SettingsState): MeasurementSystem {
  return resolveMeasurementSystem(state.measurementSystem, browserLocale());
}
