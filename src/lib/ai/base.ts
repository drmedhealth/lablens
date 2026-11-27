import type { ProviderId } from "@/lib/domain/schemas";

import { ProviderError, hintFor } from "./errors";
import { parseModelJson, toJsonSchema } from "./json";
import { withRetry, type RetryOptions } from "./retry";
import type {
  ChatMessage,
  GenerateJSONRequest,
  LLMProvider,
  ProviderCapabilities,
  RawJSONRequest,
  StreamTextRequest,
} from "./types";

export interface ProviderImplementation {
  id: ProviderId;
  model: string;
  capabilities: ProviderCapabilities;
  /** Returns the model's raw text for a structured-output request. */
  requestJSON(request: RawJSONRequest): Promise<string>;
  streamText(request: StreamTextRequest): AsyncGenerator<string, void, undefined>;
  testConnection(signal?: AbortSignal): Promise<void>;
}

export interface DefineProviderOptions {
  /** Number of re-asks when the reply fails validation. */
  repairAttempts?: number;
  retry?: Omit<RetryOptions, "signal">;
}

function repairMessages(
  messages: readonly ChatMessage[],
  badReply: string,
  error: string,
): ChatMessage[] {
  // The conversation always ends on a user turn (no assistant prefill).
  return [
    ...messages,
    { role: "assistant", text: badReply },
    {
      role: "user",
      text:
        "Your previous reply did not match the required JSON schema.\n" +
        `Validation errors:\n${error}\n\n` +
        "Reply again with only the corrected JSON object.",
    },
  ];
}

/**
 * Wraps a provider implementation with shared behaviour: zod-to-JSON-Schema
 * conversion, retry with backoff, JSON repair, validation and re-asking.
 */
export function defineProvider(
  impl: ProviderImplementation,
  { repairAttempts = 1, retry }: DefineProviderOptions = {},
): LLMProvider {
  return {
    id: impl.id,
    model: impl.model,
    capabilities: impl.capabilities,

    async generateJSON<T>(request: GenerateJSONRequest<T>): Promise<T> {
      const jsonSchema = toJsonSchema(request.schema);
      let messages: readonly ChatMessage[] = request.messages;
      let lastError = "";

      for (let attempt = 0; attempt <= repairAttempts; attempt++) {
        const text = await withRetry(
          () =>
            impl.requestJSON({
              jsonSchema,
              schemaName: request.schemaName,
              system: request.system,
              messages,
              signal: request.signal,
            }),
          { ...retry, signal: request.signal },
        );
        const parsed = parseModelJson(text, request.schema);
        if (parsed.ok) return parsed.value;
        lastError = parsed.error;
        messages = repairMessages(request.messages, text, parsed.error);
      }

      throw new ProviderError({
        kind: "invalid_response",
        provider: impl.id,
        message: `The model returned data in an unexpected format. ${lastError}`.trim(),
        hint: hintFor("invalid_response", impl.id),
      });
    },

    streamText: (request) => impl.streamText(request),

    testConnection: (signal) => impl.testConnection(signal),
  };
}
