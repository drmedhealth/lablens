import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";

import { ExtractionSchema } from "@/lib/domain/schemas";
import { collect } from "@/test/fetchMock";

import {
  createAnthropicProvider,
  mapAnthropicError,
  toAnthropicMessages,
  type AnthropicClient,
} from "./anthropic";

type StreamParams = Record<string, unknown>;

function fakeMessage(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    stop_reason: "end_turn",
    stop_details: null,
    content: [{ type: "text", text: '{"reportDate":null,"labName":null,"markers":[]}' }],
    ...overrides,
  } as unknown as Anthropic.Beta.BetaMessage;
}

function fakeClient(message: Anthropic.Beta.BetaMessage, events: unknown[] = []) {
  const calls: { params: StreamParams; options: unknown }[] = [];
  const retrieve = vi.fn(async () => ({ id: "claude-opus-5-5" }));
  const client = {
    beta: {
      messages: {
        stream: (params: StreamParams, options: unknown) => {
          calls.push({ params, options });
          return {
            finalMessage: async () => message,
            async *[Symbol.asyncIterator]() {
              yield* events;
            },
          };
        },
      },
    },
    models: { retrieve },
  } as unknown as AnthropicClient;
  return { client, calls, retrieve };
}

const config = {
  id: "anthropic" as const,
  apiKey: "sk-ant-test",
  model: "claude-opus-5-5",
  baseUrl: null,
};

describe("Anthropic adapter", () => {
  it("uses structured outputs, explicit effort, fallbacks and no sampling params", async () => {
    const { client, calls } = fakeClient(fakeMessage());
    const provider = createAnthropicProvider(config, () => client);
    const controller = new AbortController();

    await provider.generateJSON({
      schema: ExtractionSchema,
      schemaName: "x",
      system: "sys",
      messages: [{ role: "user", text: "extract" }],
      signal: controller.signal,
    });

    const { params, options } = calls[0]!;
    expect(params).toMatchObject({
      model: "claude-opus-5-5",
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema" } },
    });
    for (const banned of ["temperature", "top_p", "top_k", "thinking", "tool_choice"]) {
      expect(params).not.toHaveProperty(banned);
    }
    const messages = params.messages as { role: string }[];
    expect(messages.at(-1)?.role).toBe("user");
    expect(options).toEqual({ signal: controller.signal });
  });

  it("converts PDFs to document blocks and images to image blocks", () => {
    const [message] = toAnthropicMessages([
      {
        role: "user",
        text: "go",
        attachments: [
          { kind: "pdf", mediaType: "application/pdf", data: "UERG", name: "r.pdf" },
          { kind: "image", mediaType: "image/png", data: "iVBO", name: "p.png" },
        ],
      },
    ]);
    expect(message?.content).toEqual([
      {
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: "UERG" },
        title: "r.pdf",
      },
      { type: "image", source: { type: "base64", media_type: "image/png", data: "iVBO" } },
      { type: "text", text: "go" },
    ]);
  });

  it("checks stop_reason and surfaces refusals", async () => {
    const { client } = fakeClient(
      fakeMessage({
        stop_reason: "refusal",
        stop_details: { type: "refusal", category: null, explanation: "policy" },
      }),
    );
    const provider = createAnthropicProvider(config, () => client);
    await expect(
      provider.generateJSON({
        schema: ExtractionSchema,
        schemaName: "x",
        system: "s",
        messages: [{ role: "user", text: "x" }],
      }),
    ).rejects.toMatchObject({ kind: "refusal" });
  });

  it("flags truncated output", async () => {
    const { client } = fakeClient(fakeMessage({ stop_reason: "max_tokens" }));
    const provider = createAnthropicProvider(config, () => client);
    await expect(
      provider.generateJSON({
        schema: ExtractionSchema,
        schemaName: "x",
        system: "s",
        messages: [{ role: "user", text: "x" }],
      }),
    ).rejects.toMatchObject({ kind: "truncated" });
  });

  it("streams text deltas", async () => {
    const events = [
      { type: "content_block_delta", delta: { type: "text_delta", text: "Hello " } },
      { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "…" } },
      { type: "content_block_delta", delta: { type: "text_delta", text: "world" } },
    ];
    const { client } = fakeClient(fakeMessage(), events);
    const provider = createAnthropicProvider(config, () => client);
    await expect(
      collect(provider.streamText({ system: "s", messages: [{ role: "user", text: "x" }] })),
    ).resolves.toBe("Hello world");
  });

  it("tests the connection via the models endpoint", async () => {
    const { client, retrieve } = fakeClient(fakeMessage());
    await createAnthropicProvider(config, () => client).testConnection();
    expect(retrieve).toHaveBeenCalledWith("claude-opus-5-5", undefined, { signal: undefined });
  });

  it("requires a key", async () => {
    const provider = createAnthropicProvider(
      { ...config, apiKey: null },
      () => fakeClient(fakeMessage()).client,
    );
    await expect(provider.testConnection()).rejects.toMatchObject({ kind: "missing_key" });
  });

  it("maps SDK errors to helpful ProviderErrors", () => {
    const auth = new Anthropic.AuthenticationError(
      401,
      { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
      "invalid x-api-key",
      new Headers(),
    );
    expect(mapAnthropicError(auth, "m")).toMatchObject({ kind: "auth", status: 401 });
    const rate = new Anthropic.RateLimitError(429, undefined, "slow", new Headers());
    expect(mapAnthropicError(rate, "m").retryable).toBe(true);
    expect(mapAnthropicError(new Anthropic.APIUserAbortError(), "m").kind).toBe("aborted");
  });
});
