import type { z } from "zod";

import type { ProviderId } from "@/lib/domain/schemas";

export type ImageMediaType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

/** A file sent to the model, always base64-encoded (no data: prefix). */
export type Attachment =
  | { kind: "image"; mediaType: ImageMediaType; data: string; name: string }
  | { kind: "pdf"; mediaType: "application/pdf"; data: string; name: string };

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  attachments?: readonly Attachment[];
}

export interface GenerateJSONRequest<T> {
  /** zod schema: converted to JSON Schema for the provider and used to validate the reply. */
  schema: z.ZodType<T>;
  /** Short identifier for the schema (some providers require a name). */
  schemaName: string;
  system: string;
  messages: readonly ChatMessage[];
  signal?: AbortSignal;
}

export interface StreamTextRequest {
  system: string;
  messages: readonly ChatMessage[];
  signal?: AbortSignal;
}

export interface ProviderCapabilities {
  /** Accepts PDF documents natively. Otherwise PDFs are converted to text/images first. */
  pdf: boolean;
  images: boolean;
}

/** Common interface every provider adapter implements. */
export interface LLMProvider {
  readonly id: ProviderId;
  readonly model: string;
  readonly capabilities: ProviderCapabilities;
  /** Structured output, validated with zod (with one automatic repair attempt). */
  generateJSON<T>(request: GenerateJSONRequest<T>): Promise<T>;
  /** Streams plain text deltas. */
  streamText(request: StreamTextRequest): AsyncGenerator<string, void, undefined>;
  /** Cheap authenticated request to verify the key/model/endpoint. */
  testConnection(signal?: AbortSignal): Promise<void>;
}

export interface ProviderRuntimeConfig {
  id: ProviderId;
  apiKey: string | null;
  model: string;
  baseUrl: string | null;
}

/** Raw JSON request: adapters return model text; validation is shared. */
export interface RawJSONRequest {
  jsonSchema: Record<string, unknown>;
  schemaName: string;
  system: string;
  messages: readonly ChatMessage[];
  signal?: AbortSignal;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
