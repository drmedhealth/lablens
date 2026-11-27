import type { Attachment, ImageMediaType } from "@/lib/ai/types";
import type { ProviderId } from "@/lib/domain/schemas";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES: readonly ImageMediaType[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
];
export const ACCEPT_ATTRIBUTE = ["application/pdf", ...ACCEPTED_IMAGE_TYPES].join(",");

export type FileKind = "pdf" | "image";

export type FileValidation = { ok: true; kind: FileKind } | { ok: false; error: string };

function inferType(file: Pick<File, "name" | "type">): string {
  if (file.type) return file.type;
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "";
}

export function validateFile(file: Pick<File, "name" | "type" | "size">): FileValidation {
  const type = inferType(file);
  if (file.size === 0) return { ok: false, error: "That file is empty." };
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      error: "That file is larger than 20 MB. Try a smaller scan or fewer pages.",
    };
  }
  if (type === "application/pdf") return { ok: true, kind: "pdf" };
  if ((ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type))
    return { ok: true, kind: "image" };
  if (type === "image/heic" || type === "image/heif") {
    return {
      ok: false,
      error: "HEIC photos aren't supported by browsers yet. Export as JPEG or PNG first.",
    };
  }
  return { ok: false, error: "Please upload a PDF, PNG, JPEG or WebP file." };
}

const MB = 1024 * 1024;

/**
 * Largest encoded (base64) payload LabLens will send in one extraction request.
 * Kept a little under each provider's documented request limit, because base64
 * inflates files by a third and the prompt and JSON envelope add to the total:
 * - Gemini: inline data is capped at 20 MB per request
 * - Anthropic: 32 MB per request
 * - OpenAI: 32 MB of file input per request (images up to 20 MB each)
 * - OpenRouter: depends on the routed model; the strictest common limit is used
 * - Ollama: local, so only the app-wide 20 MB file limit applies
 */
export const PROVIDER_PAYLOAD_LIMITS: Readonly<Record<ProviderId, number>> = {
  gemini: 19 * MB,
  anthropic: 31 * MB,
  openai: 31 * MB,
  openrouter: 19 * MB,
  ollama: Number.POSITIVE_INFINITY,
};

/** Encoded size of the attachments, in bytes (base64 characters). */
export function attachmentPayloadBytes(attachments: readonly Attachment[]): number {
  return attachments.reduce((total, a) => total + a.data.length, 0);
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
}

/**
 * Returns a clear error message when the encoded upload is larger than the
 * provider accepts in one request, or null when it fits.
 */
export function payloadLimitError(
  provider: ProviderId,
  providerLabel: string,
  attachments: readonly Attachment[],
): string | null {
  const limit = PROVIDER_PAYLOAD_LIMITS[provider];
  const size = attachmentPayloadBytes(attachments);
  if (size <= limit) return null;
  return (
    `This upload is too large for ${providerLabel}: it needs about ${formatMegabytes(size)} once ` +
    `encoded, and ${providerLabel} accepts about ${formatMegabytes(limit)} per request. ` +
    "Try fewer pages or photos, a smaller scan, or a text-based PDF."
  );
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Fits an image inside `maxSide` × `maxSide`, preserving aspect ratio. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** SHA-256 fingerprint of the selected file bytes (order-sensitive for multi-photo uploads). */
export async function hashFiles(files: readonly Blob[]): Promise<string> {
  const digests: string[] = [];
  for (const file of files) {
    digests.push(toHex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())));
  }
  if (digests.length === 1) return digests[0] as string;
  const joined = new TextEncoder().encode(digests.join(":"));
  return toHex(await crypto.subtle.digest("SHA-256", joined));
}
