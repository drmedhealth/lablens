/**
 * Browser-only helpers for turning an uploaded file into model input.
 * Everything here runs locally; nothing is uploaded until a provider call.
 */
import type { PDFDocumentProxy } from "pdfjs-dist";

import type { Attachment } from "@/lib/ai/types";

import { bytesToBase64, fitWithin } from "./files";

const MAX_IMAGE_SIDE = 2000;
/** Scanned PDFs are rendered to images only for providers that can't read PDFs (Ollama). */
export const MAX_RENDERED_PAGES = 4;
/** Long PDFs: only the first pages' text is read (lab results rarely run longer). */
export const MAX_TEXT_PAGES = 30;
const PDF_WORKER_URL = "/pdf.worker.min.mjs";

async function canvasToJpegBase64(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode image"))),
      "image/jpeg",
      0.9,
    ),
  );
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

/** Downscales large photos to save tokens and bandwidth, re-encoding as JPEG. */
export async function prepareImage(file: File): Promise<Attachment> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    return {
      kind: "image",
      mediaType: "image/jpeg",
      data: await canvasToJpegBase64(canvas),
      name: file.name,
    };
  } finally {
    bitmap.close();
  }
}

/** Opens a PDF with pdf.js, runs `fn`, and always tears down the worker. */
async function withPdf<T>(
  bytes: Uint8Array,
  fn: (doc: PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
  // pdf.js transfers the buffer to its worker, so give it a copy.
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    return await fn(await task.promise);
  } finally {
    await task.destroy();
  }
}

export interface PdfText {
  text: string;
  /** Total pages in the document. */
  pageCount: number;
  /** Pages whose text was read (at most MAX_TEXT_PAGES). */
  pagesRead: number;
}

/** Extracts the text layer of the first MAX_TEXT_PAGES pages (empty for scans). */
export async function extractPdfText(bytes: Uint8Array): Promise<PdfText> {
  return withPdf(bytes, async (doc) => {
    const pages: string[] = [];
    const pagesRead = Math.min(doc.numPages, MAX_TEXT_PAGES);
    for (let i = 1; i <= pagesRead; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items
        .map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : ""))
        .join("");
      pages.push(line);
    }
    return { text: pages.join("\n\n").trim(), pageCount: doc.numPages, pagesRead };
  });
}

export interface RenderedPages {
  attachments: Attachment[];
  /** Total pages in the document; more than attachments.length when capped. */
  pageCount: number;
}

/** Renders the first pages of a PDF to JPEG images (for providers without PDF input). */
export async function renderPdfPages(bytes: Uint8Array, name: string): Promise<RenderedPages> {
  return withPdf(bytes, async (doc) => {
    const attachments: Attachment[] = [];
    const count = Math.min(doc.numPages, MAX_RENDERED_PAGES);
    for (let i = 1; i <= count; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2, MAX_IMAGE_SIDE / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      attachments.push({
        kind: "image",
        mediaType: "image/jpeg",
        data: await canvasToJpegBase64(canvas),
        name: `${name} (page ${i})`,
      });
    }
    return { attachments, pageCount: doc.numPages };
  });
}
