import type { ProviderId } from "@/lib/domain/schemas";

import { defineProvider } from "../base";
import { ProviderError, hintFor, missingKeyError } from "../errors";
import { guardStream, request } from "../http";
import { readSSE } from "../stream";
import type { ChatMessage, FetchLike, LLMProvider, ProviderRuntimeConfig } from "../types";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

interface ChatCompletionMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

interface ChatCompletionResponse {
  choices?: {
    finish_reason?: string | null;
    message?: { content?: string | null; refusal?: string | null };
  }[];
}

interface ChatCompletionChunk {
  choices?: { delta?: { content?: string | null } }[];
}

export function toOpenAIMessages(
  system: string,
  messages: readonly ChatMessage[],
): ChatCompletionMessage[] {
  return [
    { role: "system", content: system },
    ...messages.map((message): ChatCompletionMessage => {
      if (!message.attachments?.length) return { role: message.role, content: message.text };
      const parts: ContentPart[] = message.attachments.map((a) =>
        a.kind === "pdf"
          ? {
              type: "file",
              file: { filename: a.name, file_data: `data:${a.mediaType};base64,${a.data}` },
            }
          : { type: "image_url", image_url: { url: `data:${a.mediaType};base64,${a.data}` } },
      );
      parts.push({ type: "text", text: message.text });
      return { role: message.role, content: parts };
    }),
  ];
}

export interface OpenAICompatibleOptions {
  id: Extract<ProviderId, "openai" | "openrouter">;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
  /** Cheap authenticated request used by "Test connection". */
  testPath: (model: string) => string;
  fetchImpl?: FetchLike;
}

/** Shared adapter for OpenAI and OpenAI-compatible APIs (OpenRouter). */
export function createOpenAICompatibleProvider(
  config: ProviderRuntimeConfig,
  options: OpenAICompatibleOptions,
): LLMProvider {
  const { id, baseUrl, fetchImpl } = options;
  const { model } = config;

  const headers = (): Record<string, string> => {
    if (!config.apiKey) throw missingKeyError(id);
    return { Authorization: `Bearer ${config.apiKey}`, ...options.extraHeaders };
  };

  return defineProvider({
    id,
    model,
    capabilities: { pdf: true, images: true },

    async requestJSON({ jsonSchema, schemaName, system, messages, signal }) {
      const response = await request({
        provider: id,
        model,
        url: `${baseUrl}/chat/completions`,
        headers: headers(),
        signal,
        fetchImpl,
        body: {
          model,
          messages: toOpenAIMessages(system, messages),
          response_format: {
            type: "json_schema",
            json_schema: { name: schemaName, strict: true, schema: jsonSchema },
          },
        },
      });
      const json = (await response.json()) as ChatCompletionResponse;
      const choice = json.choices?.[0];
      if (choice?.message?.refusal) {
        throw new ProviderError({
          kind: "refusal",
          provider: id,
          message: `The model declined: ${choice.message.refusal}`,
          hint: hintFor("refusal", id),
        });
      }
      if (choice?.finish_reason === "length") {
        throw new ProviderError({
          kind: "truncated",
          provider: id,
          message: "The response hit the output token limit.",
          hint: hintFor("truncated", id),
        });
      }
      return choice?.message?.content ?? "";
    },

    async *streamText({ system, messages, signal }) {
      const response = await request({
        provider: id,
        model,
        url: `${baseUrl}/chat/completions`,
        headers: headers(),
        signal,
        fetchImpl,
        body: { model, stream: true, messages: toOpenAIMessages(system, messages) },
      });
      for await (const data of guardStream(id, readSSE(response))) {
        if (data === "[DONE]") return;
        let chunk: ChatCompletionChunk;
        try {
          chunk = JSON.parse(data) as ChatCompletionChunk;
        } catch {
          continue; // keep-alive comments or partial frames
        }
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      }
    },

    async testConnection(signal) {
      await request({
        provider: id,
        model,
        url: `${baseUrl}${options.testPath(model)}`,
        headers: headers(),
        signal,
        fetchImpl,
      });
    },
  });
}
