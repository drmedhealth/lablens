import type { ProviderConfig, ProviderId } from "@/lib/domain/schemas";

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  defaultModel: string;
  /** Suggested alternatives shown as hints in Settings. */
  modelHints: readonly string[];
  requiresKey: boolean;
  defaultBaseUrl: string | null;
  keyUrl: string | null;
  keyPlaceholder: string;
  supportsPdf: boolean;
  note: string;
}

export const PROVIDER_META: Readonly<Record<ProviderId, ProviderMeta>> = {
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    defaultModel: "claude-opus-5-5",
    modelHints: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
    requiresKey: true,
    defaultBaseUrl: null,
    keyUrl: "https://platform.claude.com/settings/keys",
    keyPlaceholder: "sk-ant-…",
    supportsPdf: true,
    note: "Default. Native PDF and image understanding with structured outputs.",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    defaultModel: "gpt-5.5",
    modelHints: ["gpt-5.5", "gpt-5.4-mini"],
    requiresKey: true,
    defaultBaseUrl: null,
    keyUrl: "https://platform.openai.com/api-keys",
    keyPlaceholder: "sk-…",
    supportsPdf: true,
    note: "Chat Completions with strict JSON schema output.",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    defaultModel: "gemini-3.8-flash",
    modelHints: ["gemini-3.8-flash", "gemini-3.6-flash"],
    requiresKey: true,
    defaultBaseUrl: null,
    keyUrl: "https://aistudio.google.com/apikey",
    keyPlaceholder: "AIza…",
    supportsPdf: true,
    note: "generateContent with a JSON response schema.",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    defaultModel: "anthropic/claude-opus-5.5",
    modelHints: ["anthropic/claude-opus-5.5", "openai/gpt-5.5", "google/gemini-3.8-flash"],
    requiresKey: true,
    defaultBaseUrl: null,
    keyUrl: "https://openrouter.ai/settings/keys",
    keyPlaceholder: "sk-or-…",
    supportsPdf: true,
    note: "One key, many models. Use a vision-capable model.",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (local)",
    defaultModel: "llama3.2-vision",
    modelHints: ["llama3.2-vision", "qwen2.5vl", "gemma3"],
    requiresKey: false,
    defaultBaseUrl: "http://localhost:11434",
    keyUrl: null,
    keyPlaceholder: "Not required",
    supportsPdf: false,
    note: "Runs on your machine. Requires OLLAMA_ORIGINS to allow this site.",
  },
};

export const DEFAULT_PROVIDER: ProviderId = "anthropic";

export function defaultProviderConfig(id: ProviderId): ProviderConfig {
  const meta = PROVIDER_META[id];
  return { model: meta.defaultModel, baseUrl: meta.defaultBaseUrl };
}
