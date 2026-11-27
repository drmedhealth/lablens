import { beforeEach, describe, expect, it } from "vitest";

import { PROVIDER_META } from "@/lib/ai/registry";
import { clearAllApiKeys } from "@/lib/crypto/keyStore";

import { selectIsProviderReady, useSettingsStore } from "./settingsStore";

const PERSIST_KEY = "lablens.settings.v1";

beforeEach(async () => {
  localStorage.clear();
  await clearAllApiKeys();
  useSettingsStore.setState({ activeProvider: "anthropic", storedKeys: {} });
});

describe("settingsStore", () => {
  it("defaults to Anthropic with claude-opus-5-5", () => {
    const state = useSettingsStore.getState();
    expect(state.activeProvider).toBe("anthropic");
    expect(state.providers.anthropic.model).toBe("claude-opus-5-5");
    expect(state.providers.ollama.baseUrl).toBe(PROVIDER_META.ollama.defaultBaseUrl);
  });

  it("persists settings but never API keys", async () => {
    await useSettingsStore.getState().storeKey("anthropic", "sk-ant-should-not-leak");
    useSettingsStore.getState().updateProviderConfig("anthropic", { model: "claude-sonnet-5-5" });
    const persisted = localStorage.getItem(PERSIST_KEY) ?? "";
    expect(persisted).toContain("claude-sonnet-5-5");
    expect(persisted).not.toContain("sk-ant-should-not-leak");
    expect(persisted).not.toContain("storedKeys");
  });

  it("tracks readiness: key needed for cloud providers, none for Ollama", async () => {
    expect(selectIsProviderReady(useSettingsStore.getState())).toBe(false);
    await useSettingsStore.getState().storeKey("anthropic", "sk-ant-1");
    expect(selectIsProviderReady(useSettingsStore.getState())).toBe(true);
    useSettingsStore.getState().setActiveProvider("ollama");
    expect(selectIsProviderReady(useSettingsStore.getState())).toBe(true);
    await useSettingsStore.getState().clearAllKeys();
    useSettingsStore.getState().setActiveProvider("anthropic");
    expect(selectIsProviderReady(useSettingsStore.getState())).toBe(false);
  });

  it("ignores corrupted persisted data on rehydrate", async () => {
    localStorage.setItem(
      PERSIST_KEY,
      JSON.stringify({ state: { activeProvider: "evil" }, version: 1 }),
    );
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().activeProvider).toBe("anthropic");
  });
});
