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

/** Name given to attachments sent to a provider (the real file name may identify the patient). */
export const GENERIC_NAME = "lab-report";

export const UNREDACTED_PHOTO_NOTICE =
  "Not redacted: photos can't be redacted on-device, so this image was sent to your AI provider " +
  "as-is, including any name, date of birth or IDs visible in it. The model is told not to copy " +
  "identifiers into its answer, and LabLens doesn't store the image. To keep identifiers on your " +
  "device, upload a text-based PDF or cover them before taking the photo.";

export const UNREDACTED_SCAN_NOTICE =
  "Not redacted: this PDF has no readable text layer (it looks like a scan), so it was sent to " +
  "your AI provider as-is, including any identifiers printed on it. The model is told not to copy " +
  "them into its answer.";

export const NO_IDENTIFIERS_NOTICE =
  "No identifiers detected; your report may use labels we don't recognise. The text was sent " +
  "as extracted, so any name, date of birth or ID on it may have reached your AI provider.";

/** Converts a File into provider-ready content, applying local redaction where possible. */
export async function prepareUpload(file: File, options: PrepareOptions): Promise<PreparedUpload> {
  const validation = validateFile(file);
  if (!validation.ok) throw new Error(validation.error);

  const browser = await import("./browserFiles");
  const notices: string[] = [];

  if (validation.kind === "image") {
    if (options.redact) notices.push(UNREDACTED_PHOTO_NOTICE);
    const image = await browser.prepareImage(file);
    return {
      fileName: file.name,
      // The file name often contains the patient's name, so it is never sent.
      content: { kind: "attachments", attachments: [{ ...image, name: GENERIC_NAME }] },
      redactedCount: 0,
      notices,
    };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { text } = await browser.extractPdfText(bytes).catch(() => ({ text: "", pageCount: 0 }));
  const strategy = planPdfStrategy({ ...options, textLength: text.length });

  if (strategy === "text") {
    const result = options.redact ? redactPII(text) : { text, count: 0 };
    if (options.redact && result.count === 0) notices.push(NO_IDENTIFIERS_NOTICE);
    return {
      fileName: file.name,
      content: { kind: "text", text: result.text },
      redactedCount: result.count,
      notices,
    };
  }

  if (options.redact) notices.push(UNREDACTED_SCAN_NOTICE);

  const attachments: Attachment[] =
    strategy === "pdf"
      ? [
          {
            kind: "pdf",
            mediaType: "application/pdf",
            data: bytesToBase64(bytes),
            name: `${GENERIC_NAME}.pdf`,
          },
        ]
      : await browser.renderPdfPages(bytes, GENERIC_NAME);

  return {
    fileName: file.name,
    content: { kind: "attachments", attachments },
    redactedCount: 0,
    notices,
  };
}
