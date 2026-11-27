import { PROVIDER_META } from "@/lib/ai/registry";
import type { Attachment } from "@/lib/ai/types";
import { redactPII } from "@/lib/domain/redact";
import type { ProviderId } from "@/lib/domain/schemas";

import { bytesToBase64, payloadLimitError, validateFile } from "./files";

/** Minimum characters for a PDF text layer to count as machine-readable. */
export const MIN_TEXT_LAYER_CHARS = 200;

/** Most photos accepted for one report (one photo per page). */
export const MAX_PHOTOS = 8;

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
  /** Notices to surface to the user (privacy, truncated pages, ...). */
  notices: string[];
}

export interface PrepareOptions {
  redact: boolean;
  providerSupportsPdf: boolean;
  /** Used for provider-specific request size limits. Omitted: no provider limit. */
  providerId?: ProviderId;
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

export function truncatedTextNotice(read: number, total: number): string {
  return (
    `Long PDF: only the first ${read} of ${total} pages were read. ` +
    "If results are missing, upload the pages with results as a separate file."
  );
}

export function renderedPagesNotice(sent: number, total: number): string {
  return (
    `Only the first ${sent} of ${total} pages were sent. This PDF is a scan and the selected ` +
    "provider can't read PDFs, so its pages are sent as images, up to " +
    `${sent}. Upload later pages separately, or choose a provider that reads PDFs.`
  );
}

function assertFits(options: PrepareOptions, attachments: readonly Attachment[]): void {
  if (!options.providerId) return;
  const message = payloadLimitError(
    options.providerId,
    PROVIDER_META[options.providerId].label,
    attachments,
  );
  if (message) throw new Error(message);
}

/** Validates a selection: one PDF, or up to MAX_PHOTOS photos of one report. */
export function validateSelection(files: readonly File[]): string | null {
  if (files.length === 0) return "Choose a file to analyse.";
  const kinds: string[] = [];
  for (const file of files) {
    const validation = validateFile(file);
    if (!validation.ok)
      return files.length > 1 ? `${file.name}: ${validation.error}` : validation.error;
    kinds.push(validation.kind);
  }
  if (files.length === 1) return null;
  if (kinds.includes("pdf"))
    return "Choose one PDF, or several photos of the same report, not both.";
  if (files.length > MAX_PHOTOS) return `Choose at most ${MAX_PHOTOS} photos per report.`;
  return null;
}

/** Converts the chosen file(s) into provider-ready content, redacting locally where possible. */
export async function prepareUpload(
  input: File | readonly File[],
  options: PrepareOptions,
): Promise<PreparedUpload> {
  const files: readonly File[] = input instanceof File ? [input] : input;
  const selectionError = validateSelection(files);
  if (selectionError) throw new Error(selectionError);
  const first = files[0] as File;
  const fileName = files.length === 1 ? first.name : `${first.name} (+${files.length - 1} more)`;

  const browser = await import("./browserFiles");
  const notices: string[] = [];
  const firstValidation = validateFile(first);

  if (firstValidation.ok && firstValidation.kind === "image") {
    if (options.redact) notices.push(UNREDACTED_PHOTO_NOTICE);
    const attachments: Attachment[] = [];
    for (const [index, file] of files.entries()) {
      const image = await browser.prepareImage(file);
      // The file name often contains the patient's name, so it is never sent.
      const name = files.length === 1 ? GENERIC_NAME : `${GENERIC_NAME} (page ${index + 1})`;
      attachments.push({ ...image, name });
    }
    assertFits(options, attachments);
    return { fileName, content: { kind: "attachments", attachments }, redactedCount: 0, notices };
  }

  const bytes = new Uint8Array(await first.arrayBuffer());
  const pdfText = await browser
    .extractPdfText(bytes)
    .catch(() => ({ text: "", pageCount: 0, pagesRead: 0 }));
  const strategy = planPdfStrategy({ ...options, textLength: pdfText.text.length });

  if (strategy === "text") {
    if (pdfText.pageCount > pdfText.pagesRead) {
      notices.push(truncatedTextNotice(pdfText.pagesRead, pdfText.pageCount));
    }
    const result = options.redact ? redactPII(pdfText.text) : { text: pdfText.text, count: 0 };
    if (options.redact && result.count === 0) notices.push(NO_IDENTIFIERS_NOTICE);
    return {
      fileName,
      content: { kind: "text", text: result.text },
      redactedCount: result.count,
      notices,
    };
  }

  if (options.redact) notices.push(UNREDACTED_SCAN_NOTICE);

  let attachments: Attachment[];
  if (strategy === "pdf") {
    attachments = [
      {
        kind: "pdf",
        mediaType: "application/pdf",
        data: bytesToBase64(bytes),
        name: `${GENERIC_NAME}.pdf`,
      },
    ];
  } else {
    const rendered = await browser.renderPdfPages(bytes, GENERIC_NAME);
    attachments = rendered.attachments;
    if (rendered.pageCount > attachments.length) {
      notices.push(renderedPagesNotice(attachments.length, rendered.pageCount));
    }
  }
  assertFits(options, attachments);

  return { fileName, content: { kind: "attachments", attachments }, redactedCount: 0, notices };
}
