import { createAnthropicProvider } from "./providers/anthropic";
import { createGeminiProvider } from "./providers/gemini";
import { createOllamaProvider } from "./providers/ollama";
import { createOpenAIProvider } from "./providers/openai";
import { createOpenRouterProvider } from "./providers/openrouter";
import type { LLMProvider, ProviderRuntimeConfig } from "./types";

/** Creates the adapter for the configured provider. */
export function createProvider(config: ProviderRuntimeConfig): LLMProvider {
  switch (config.id) {
    case "anthropic":
      return createAnthropicProvider(config);
    case "openai":
      return createOpenAIProvider(config);
    case "gemini":
      return createGeminiProvider(config);
    case "openrouter":
      return createOpenRouterProvider(config);
    case "ollama":
      return createOllamaProvider(config);
  }
}

export type { LLMProvider, ProviderRuntimeConfig } from "./types";
