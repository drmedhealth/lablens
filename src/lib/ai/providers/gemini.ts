import { defineProvider } from "../base";
import { ProviderError, hintFor, missingKeyError } from "../errors";
import { guardStream, request } from "../http";
import { readSSE } from "../stream";
import type { ChatMessage, FetchLike, LLMProvider, ProviderRuntimeConfig } from "../types";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
}

export function toGeminiContents(messages: readonly ChatMessage[]): GeminiContent[] {
  return messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [
      ...(message.attachments ?? []).map((a): GeminiPart => ({
        inlineData: { mimeType: a.mediaType, data: a.data },
      })),
      { text: message.text },
    ],
  }));
}

const BLOCKED_REASONS = new Set([
  "SAFETY",
  "RECITATION",
  "PROHIBITED_CONTENT",
  "BLOCKLIST",
  "SPII",
]);

/** Checks block/finish reasons, then returns the concatenated answer text. */
export function readGeminiText(json: GeminiResponse, final: boolean): string {
  if (json.promptFeedback?.blockReason) {
    throw new ProviderError({
      kind: "refusal",
      provider: "gemini",
      message: `Gemini blocked the request (${json.promptFeedback.blockReason}).`,
      hint: hintFor("refusal", "gemini"),
    });
  }
  const candidate = json.candidates?.[0];
  const reason = candidate?.finishReason;
  if (reason && BLOCKED_REASONS.has(reason)) {
    throw new ProviderError({
      kind: "refusal",
      provider: "gemini",
      message: `Gemini stopped the response (${reason}).`,
      hint: hintFor("refusal", "gemini"),
    });
  }
  if (final && reason === "MAX_TOKENS") {
    throw new ProviderError({
      kind: "truncated",
      provider: "gemini",
      message: "The response hit the output token limit.",
      hint: hintFor("truncated", "gemini"),
    });
  }
  return (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
}

export function createGeminiProvider(
  config: ProviderRuntimeConfig,
  fetchImpl?: FetchLike,
): LLMProvider {
  const { model } = config;
  const modelPath = `${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}`;
  const headers = (): Record<string, string> => {
    if (!config.apiKey) throw missingKeyError("gemini");
    return { "x-goog-api-key": config.apiKey };
  };

  return defineProvider({
    id: "gemini",
    model,
    capabilities: { pdf: true, images: true },

    async requestJSON({ jsonSchema, system, messages, signal }) {
      const response = await request({
        provider: "gemini",
        model,
        url: `${modelPath}:generateContent`,
        headers: headers(),
        signal,
        fetchImpl,
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents: toGeminiContents(messages),
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
          },
        },
      });
      return readGeminiText((await response.json()) as GeminiResponse, true);
    },

    async *streamText({ system, messages, signal }) {
      const response = await request({
        provider: "gemini",
        model,
        url: `${modelPath}:streamGenerateContent?alt=sse`,
        headers: headers(),
        signal,
        fetchImpl,
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents: toGeminiContents(messages),
        },
      });
      for await (const data of guardStream("gemini", readSSE(response))) {
        let chunk: GeminiResponse;
        try {
          chunk = JSON.parse(data) as GeminiResponse;
        } catch {
          continue;
        }
        const text = readGeminiText(chunk, false);
        if (text) yield text;
      }
    },

    async testConnection(signal) {
      await request({
        provider: "gemini",
        model,
        url: modelPath,
        headers: headers(),
        signal,
        fetchImpl,
      });
    },
  });
}
