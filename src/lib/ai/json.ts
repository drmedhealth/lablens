import { z } from "zod";

/** Converts a zod schema to a plain JSON Schema object accepted by every provider. */
export function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, {
    target: "draft-2020-12",
  }) as Record<string, unknown>;
  return rest;
}

/**
 * Pulls a JSON value out of model text: strips Markdown fences and any prose
 * around the outermost object/array.
 */
export function extractJsonText(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced?.[1] ?? text).trim();
  const start = body.search(/[[{]/);
  if (start === -1) return body;
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  const end = body.lastIndexOf(close);
  return end > start ? body.slice(start, end + 1) : body.slice(start);
}

/** Light-touch repairs for common LLM JSON mistakes. */
export function repairJson(text: string): string {
  let repaired = text
    // smart quotes -> straight quotes
    .replace(/[“”]/g, '"')
    // trailing commas before } or ]
    .replace(/,\s*([}\]])/g, "$1");

  // Close brackets left open by a truncated reply.
  const stack: string[] = [];
  let inString = false;
  for (let i = 0; i < repaired.length; i++) {
    const ch = repaired[i];
    if (ch === "\\" && inString) {
      i++;
      continue;
    }
    if (ch === '"') inString = !inString;
    else if (!inString && (ch === "{" || ch === "[")) stack.push(ch === "{" ? "}" : "]");
    else if (!inString && (ch === "}" || ch === "]")) stack.pop();
  }
  if (inString) repaired += '"';
  repaired = repaired.replace(/,\s*$/, "");
  while (stack.length > 0) repaired += stack.pop();
  return repaired;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Parses model text into a validated value, attempting a repair if needed. */
export function parseModelJson<T>(text: string, schema: z.ZodType<T>): ParseResult<T> {
  const candidate = extractJsonText(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    try {
      parsed = JSON.parse(repairJson(candidate));
    } catch (error) {
      return { ok: false, error: `Invalid JSON: ${(error as Error).message}` };
    }
  }
  const result = schema.safeParse(parsed);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, error: z.prettifyError(result.error) };
}
