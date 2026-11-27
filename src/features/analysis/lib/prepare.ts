import type { Attachment } from "@/lib/ai/types";
import { redactPII } from "@/lib/domain/redact";

import { bytesToBase64, validateFile } from "./files";

/** Minimum characters for a PDF text layer to count as machine-readable. */
export const MIN_TEXT_LAYER_CHARS = 200;

export type PdfStrategy = "text" | "pdf" | "images";

/**
 * Chooses how a PDF is sent:
 * - redaction on + readable text  -> redacted text only (the raw PDF never leaves the device)
 * - provider reads PDFs           -> the PDF document
 * - otherwise                     -> text if readable, else rendered page images
 */
export function planPdfStrategy(input: {
  redact: boolean;
  providerSupportsPdf: boolean;
  textLength: number;
}): PdfStrategy {
  const readable = input.textLength >= MIN_TEXT_LAYER_CHARS;
  if (input.redact && readable) return "text";
  if (input.providerSupportsPdf) return "pdf";
  return readable ? "text" : "images";
}

export type PreparedContent =
  { kind: "text"; text: string } | { kind: "attachments"; attachments: Attachment[] };

export interface PreparedUpload {
  fileName: string;
  content: PreparedContent;
  redactedCount: number;
  /** Privacy notices to surface to the user (e.g. image could not be redacted). */
  notices: string[];
}

export interface PrepareOptions {
  redact: boolean;
  providerSupportsPdf: boolean;
}

/** Converts a File into provider-ready content, applying local redaction where possible. */
export async function prepareUpload(file: File, options: PrepareOptions): Promise<PreparedUpload> {
  const validation = validateFile(file);
  if (!validation.ok) throw new Error(validation.error);

  const browser = await import("./browserFiles");
  const notices: string[] = [];

  if (validation.kind === "image") {
    if (options.redact) {
      notices.push(
        "Photos can't be redacted on-device. The model is instructed to ignore names, dates of birth and IDs, and LabLens never stores them.",
      );
    }
    return {
      fileName: file.name,
      content: { kind: "attachments", attachments: [await browser.prepareImage(file)] },
      redactedCount: 0,
      notices,
    };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { text } = await browser.extractPdfText(bytes).catch(() => ({ text: "", pageCount: 0 }));
  const strategy = planPdfStrategy({ ...options, textLength: text.length });

  if (strategy === "text") {
    const result = options.redact ? redactPII(text) : { text, count: 0 };
    return {
      fileName: file.name,
      content: { kind: "text", text: result.text },
      redactedCount: result.count,
      notices,
    };
  }

  if (options.redact) {
    notices.push(
      "This PDF is a scan without a text layer, so identifiers couldn't be removed on-device. The model is instructed to ignore them.",
    );
  }

  const attachments: Attachment[] =
    strategy === "pdf"
      ? [{ kind: "pdf", mediaType: "application/pdf", data: bytesToBase64(bytes), name: file.name }]
      : await browser.renderPdfPages(bytes, file.name);

  return {
    fileName: file.name,
    content: { kind: "attachments", attachments },
    redactedCount: 0,
    notices,
  };
}
