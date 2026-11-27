import type { ImageMediaType } from "@/lib/ai/types";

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
