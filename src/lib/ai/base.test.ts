import { describe, expect, it } from "vitest";
import { z } from "zod";

import { defineProvider, type ProviderImplementation } from "./base";
import type { RawJSONRequest } from "./types";

const Schema = z.object({ value: z.number() });

function fakeImpl(replies: string[]): ProviderImplementation & { calls: RawJSONRequest[] } {
  const calls: RawJSONRequest[] = [];
  return {
    calls,
    id: "openai",
    model: "m",
    capabilities: { pdf: true, images: true },
    requestJSON: async (req) => {
      calls.push(req);
      return replies.shift() ?? "";
    },
    streamText: async function* () {
      yield "";
    },
    testConnection: async () => {},
  };
}

const request = {
  schema: Schema,
  schemaName: "test",
  system: "sys",
  messages: [{ role: "user" as const, text: "hi" }],
};

describe("defineProvider.generateJSON", () => {
  it("sends the converted JSON schema and returns validated data", async () => {
    const impl = fakeImpl(['{"value": 3}']);
    await expect(defineProvider(impl).generateJSON(request)).resolves.toEqual({ value: 3 });
    expect(impl.calls[0]?.jsonSchema).toMatchObject({ type: "object", required: ["value"] });
  });

  it("re-asks once with validation feedback, ending on a user turn (no prefill)", async () => {
    const impl = fakeImpl(['{"value": "three"}', '{"value": 3}']);
    await expect(defineProvider(impl).generateJSON(request)).resolves.toEqual({ value: 3 });
    const retry = impl.calls[1]?.messages ?? [];
    expect(retry.at(-2)).toMatchObject({ role: "assistant", text: '{"value": "three"}' });
    expect(retry.at(-1)?.role).toBe("user");
    expect(retry.at(-1)?.text).toMatch(/did not match/);
  });

  it("throws invalid_response after exhausting repairs", async () => {
    const impl = fakeImpl(["nope", "still nope"]);
    await expect(defineProvider(impl).generateJSON(request)).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });
});
