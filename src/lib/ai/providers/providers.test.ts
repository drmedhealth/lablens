import { describe, expect, it } from "vitest";
import { z } from "zod";

import { collect, createFetchMock, jsonResponse, streamResponse } from "@/test/fetchMock";

import { createGeminiProvider } from "./gemini";
import { createOllamaProvider } from "./ollama";
import { createOpenAIProvider } from "./openai";
import { createOpenRouterProvider } from "./openrouter";

const Schema = z.object({ ok: z.boolean() });
const jsonRequest = {
  schema: Schema,
  schemaName: "check",
  system: "sys",
  messages: [
    {
      role: "user" as const,
      text: "hello",
      attachments: [
        { kind: "image" as const, mediaType: "image/png" as const, data: "AAA", name: "a.png" },
      ],
    },
  ],
};

describe("OpenAI adapter", () => {
  it("sends strict json_schema output and bearer auth", async () => {
    const { fetchImpl, requests } = createFetchMock([
      jsonResponse({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }),
    ]);
    const provider = createOpenAIProvider(
      { id: "openai", apiKey: "sk-1", model: "gpt-5", baseUrl: null },
      fetchImpl,
    );
    await expect(provider.generateJSON(jsonRequest)).resolves.toEqual({ ok: true });

    const req = requests[0]!;
    expect(req.url).toBe("https://api.openai.com/v1/chat/completions");
    expect((req.init?.headers as Record<string, string>).Authorization).toBe("Bearer sk-1");
    expect(req.body).toMatchObject({
      model: "gpt-5",
      response_format: { type: "json_schema", json_schema: { name: "check", strict: true } },
      messages: [
        { role: "system", content: "sys" },
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: "data:image/png;base64,AAA" } },
            { type: "text", text: "hello" },
          ],
        },
      ],
    });
  });

  it("surfaces refusals", async () => {
    const { fetchImpl } = createFetchMock([
      jsonResponse({ choices: [{ message: { content: null, refusal: "no" } }] }),
    ]);
    const provider = createOpenAIProvider(
      { id: "openai", apiKey: "k", model: "m", baseUrl: null },
      fetchImpl,
    );
    await expect(provider.generateJSON(jsonRequest)).rejects.toMatchObject({ kind: "refusal" });
  });

  it("maps 401 to an auth error with a hint", async () => {
    const { fetchImpl } = createFetchMock([
      jsonResponse({ error: { message: "Incorrect API key provided" } }, { status: 401 }),
    ]);
    const provider = createOpenAIProvider(
      { id: "openai", apiKey: "bad", model: "m", baseUrl: null },
      fetchImpl,
    );
    await expect(provider.testConnection()).rejects.toMatchObject({ kind: "auth" });
  });

  it("streams SSE deltas until [DONE]", async () => {
    const { fetchImpl } = createFetchMock([
      streamResponse([
        'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" there"}}]}\n\ndata: [DONE]\n\n',
      ]),
    ]);
    const provider = createOpenAIProvider(
      { id: "openai", apiKey: "k", model: "m", baseUrl: null },
      fetchImpl,
    );
    await expect(
      collect(provider.streamText({ system: "s", messages: [{ role: "user", text: "x" }] })),
    ).resolves.toBe("Hi there");
  });

  it("sends PDFs as file parts", async () => {
    const { fetchImpl, requests } = createFetchMock([
      jsonResponse({ choices: [{ message: { content: '{"ok":false}' } }] }),
    ]);
    const provider = createOpenAIProvider(
      { id: "openai", apiKey: "k", model: "m", baseUrl: null },
      fetchImpl,
    );
    await provider.generateJSON({
      ...jsonRequest,
      messages: [
        {
          role: "user",
          text: "x",
          attachments: [{ kind: "pdf", mediaType: "application/pdf", data: "JVBE", name: "r.pdf" }],
        },
      ],
    });
    const body = requests[0]!.body as { messages: { content: unknown }[] };
    expect(body.messages[1]?.content).toContainEqual({
      type: "file",
      file: { filename: "r.pdf", file_data: "data:application/pdf;base64,JVBE" },
    });
  });
});

describe("OpenRouter adapter", () => {
  it("uses the OpenRouter endpoint and validates keys via /key", async () => {
    const { fetchImpl, requests } = createFetchMock([jsonResponse({ data: {} })]);
    const provider = createOpenRouterProvider(
      { id: "openrouter", apiKey: "sk-or", model: "google/gemini-2.5-flash", baseUrl: null },
      fetchImpl,
    );
    await provider.testConnection();
    expect(requests[0]?.url).toBe("https://openrouter.ai/api/v1/key");
    expect((requests[0]?.init?.headers as Record<string, string>)["X-Title"]).toBe("LabLens");
  });
});

describe("Gemini adapter", () => {
  it("calls generateContent with a JSON response schema and inline data", async () => {
    const { fetchImpl, requests } = createFetchMock([
      jsonResponse({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"ok":true}' }] } }],
      }),
    ]);
    const provider = createGeminiProvider(
      { id: "gemini", apiKey: "AIza", model: "gemini-2.5-flash", baseUrl: null },
      fetchImpl,
    );
    await expect(provider.generateJSON(jsonRequest)).resolves.toEqual({ ok: true });
    const req = requests[0]!;
    expect(req.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    );
    expect((req.init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("AIza");
    expect(req.body).toMatchObject({
      systemInstruction: { parts: [{ text: "sys" }] },
      contents: [
        {
          role: "user",
          parts: [{ inlineData: { mimeType: "image/png", data: "AAA" } }, { text: "hello" }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: { type: "object" },
      },
    });
  });

  it("treats safety blocks as refusals", async () => {
    const { fetchImpl } = createFetchMock([
      jsonResponse({ promptFeedback: { blockReason: "SAFETY" } }),
    ]);
    const provider = createGeminiProvider(
      { id: "gemini", apiKey: "k", model: "m", baseUrl: null },
      fetchImpl,
    );
    await expect(provider.generateJSON(jsonRequest)).rejects.toMatchObject({ kind: "refusal" });
  });

  it("streams via SSE", async () => {
    const { fetchImpl, requests } = createFetchMock([
      streamResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"A"}]}}]}\n\n',
        'data: {"candidates":[{"content":{"parts":[{"text":"B"}]},"finishReason":"STOP"}]}\n\n',
      ]),
    ]);
    const provider = createGeminiProvider(
      { id: "gemini", apiKey: "k", model: "m", baseUrl: null },
      fetchImpl,
    );
    await expect(
      collect(provider.streamText({ system: "s", messages: [{ role: "user", text: "x" }] })),
    ).resolves.toBe("AB");
    expect(requests[0]?.url).toContain(":streamGenerateContent?alt=sse");
  });
});

describe("Ollama adapter", () => {
  const config = {
    id: "ollama" as const,
    apiKey: null,
    model: "llama3.2-vision",
    baseUrl: "http://localhost:11434/",
  };

  it("posts to /api/chat with a format schema and base64 images", async () => {
    const { fetchImpl, requests } = createFetchMock([
      jsonResponse({ message: { content: '{"ok":true}' }, done: true, done_reason: "stop" }),
    ]);
    const provider = createOllamaProvider(config, fetchImpl);
    await expect(provider.generateJSON(jsonRequest)).resolves.toEqual({ ok: true });
    expect(provider.capabilities.pdf).toBe(false);
    expect(requests[0]?.url).toBe("http://localhost:11434/api/chat");
    expect(requests[0]?.body).toMatchObject({
      model: "llama3.2-vision",
      stream: false,
      format: { type: "object" },
      messages: [{ role: "system" }, { role: "user", content: "hello", images: ["AAA"] }],
    });
  });

  it("explains CORS / OLLAMA_ORIGINS on network failures", async () => {
    const { fetchImpl } = createFetchMock([new TypeError("Failed to fetch")]);
    const provider = createOllamaProvider(config, fetchImpl);
    await expect(provider.testConnection()).rejects.toMatchObject({
      kind: "network",
      hint: expect.stringContaining("OLLAMA_ORIGINS"),
    });
  });

  it("detects models that aren't installed", async () => {
    const { fetchImpl } = createFetchMock([jsonResponse({ models: [{ name: "gemma3:latest" }] })]);
    const provider = createOllamaProvider(config, fetchImpl);
    await expect(provider.testConnection()).rejects.toMatchObject({
      kind: "not_found",
      hint: expect.stringContaining("ollama pull llama3.2-vision"),
    });
  });

  it("accepts installed models tagged :latest", async () => {
    const { fetchImpl } = createFetchMock([
      jsonResponse({ models: [{ name: "llama3.2-vision:latest" }] }),
    ]);
    await expect(createOllamaProvider(config, fetchImpl).testConnection()).resolves.toBeUndefined();
  });

  it("streams NDJSON", async () => {
    const { fetchImpl } = createFetchMock([
      streamResponse([
        '{"message":{"content":"Hel"},"done":false}\n',
        '{"message":{"content":"lo"},"done":true}\n',
      ]),
    ]);
    const provider = createOllamaProvider(config, fetchImpl);
    await expect(
      collect(provider.streamText({ system: "s", messages: [{ role: "user", text: "x" }] })),
    ).resolves.toBe("Hello");
  });
});
