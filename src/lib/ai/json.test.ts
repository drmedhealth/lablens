import { describe, expect, it } from "vitest";
import { z } from "zod";

import { ExtractionSchema, InsightsResponseSchema } from "@/lib/domain/schemas";

import { extractJsonText, parseModelJson, repairJson, toJsonSchema } from "./json";

const Schema = z.object({ name: z.string(), items: z.array(z.number()) });

describe("extractJsonText", () => {
  it("strips markdown fences and surrounding prose", () => {
    expect(extractJsonText('Sure!\n```json\n{"a":1}\n```\nDone')).toBe('{"a":1}');
    expect(extractJsonText('Result: {"a":{"b":2}} hope this helps')).toBe('{"a":{"b":2}}');
  });
});

describe("repairJson", () => {
  it("removes trailing commas and closes truncated structures", () => {
    expect(JSON.parse(repairJson('{"a":[1,2,],}'))).toEqual({ a: [1, 2] });
    expect(JSON.parse(repairJson('{"a":[1,2'))).toEqual({ a: [1, 2] });
    expect(JSON.parse(repairJson('{"a":"unterminated'))).toEqual({ a: "unterminated" });
  });
});

describe("parseModelJson", () => {
  it("validates against the schema", () => {
    expect(parseModelJson('{"name":"x","items":[1]}', Schema)).toEqual({
      ok: true,
      value: { name: "x", items: [1] },
    });
  });

  it("repairs common mistakes before validating", () => {
    expect(parseModelJson('```json\n{"name":"x","items":[1,2,],}\n```', Schema).ok).toBe(true);
  });

  it("reports validation errors", () => {
    const result = parseModelJson('{"name":1,"items":[]}', Schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/name/);
  });

  it("reports unparseable text", () => {
    expect(parseModelJson("no json here", Schema).ok).toBe(false);
  });
});

describe("toJsonSchema", () => {
  it("produces a strict object schema without $schema", () => {
    const schema = toJsonSchema(ExtractionSchema);
    expect(schema.$schema).toBeUndefined();
    expect(schema).toMatchObject({ type: "object", additionalProperties: false });
    expect(schema.required).toEqual(["reportDate", "labName", "markers"]);
  });
});

describe("toJsonSchema: provider strict-mode compatibility", () => {
  // OpenAI strict mode: every object lists all properties in `required` and sets
  // additionalProperties:false. Keywords below are rejected by OpenAI strict mode
  // and/or Gemini responseJsonSchema / Anthropic structured outputs.
  const UNSUPPORTED = [
    "$schema",
    "$ref",
    "$defs",
    "definitions",
    "format",
    "pattern",
    "minLength",
    "maxLength",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minItems",
    "maxItems",
    "default",
    "oneOf",
    "allOf",
    "not",
    "if",
  ];

  function walk(
    node: unknown,
    visit: (obj: Record<string, unknown>, path: string) => void,
    path = "#",
  ) {
    if (Array.isArray(node)) node.forEach((n, i) => walk(n, visit, `${path}/${i}`));
    else if (node && typeof node === "object") {
      const obj = node as Record<string, unknown>;
      visit(obj, path);
      for (const [k, v] of Object.entries(obj)) walk(v, visit, `${path}/${k}`);
    }
  }

  it.each([
    ["extraction", ExtractionSchema],
    ["insights", InsightsResponseSchema],
  ])("%s schema is strict-mode safe", (_name, schema) => {
    const json = toJsonSchema(schema);
    walk(json, (obj, path) => {
      for (const key of UNSUPPORTED) {
        if (key in obj && !path.endsWith("/properties")) {
          throw new Error(`unsupported keyword "${key}" at ${path}`);
        }
      }
      if (obj.type === "object") {
        const props = Object.keys((obj.properties ?? {}) as Record<string, unknown>);
        expect(obj.additionalProperties, path).toBe(false);
        expect([...((obj.required ?? []) as string[])].sort(), path).toEqual([...props].sort());
      }
    });
    expect(json.type).toBe("object");
  });
});
