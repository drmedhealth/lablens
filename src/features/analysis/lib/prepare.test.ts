import { beforeEach, describe, expect, it, vi } from "vitest";

import { REDACTED } from "@/lib/domain/redact";

import {
  GENERIC_NAME,
  NO_IDENTIFIERS_NOTICE,
  prepareUpload,
  renderedPagesNotice,
  truncatedTextNotice,
  UNREDACTED_PHOTO_NOTICE,
  UNREDACTED_SCAN_NOTICE,
  validateSelection,
} from "./prepare";

const pdfText = vi.hoisted(() => ({ value: "", pages: 1 }));

vi.mock("./browserFiles", () => ({
  prepareImage: vi.fn(async (file: File) => ({
    kind: "image",
    mediaType: "image/jpeg",
    data: "aW1n",
    name: file.name,
  })),
  extractPdfText: vi.fn(async () => ({
    text: pdfText.value,
    pageCount: pdfText.pages,
    pagesRead: Math.min(pdfText.pages, 30),
  })),
  renderPdfPages: vi.fn(async (_bytes: Uint8Array, name: string) => ({
    attachments: [
      { kind: "image", mediaType: "image/jpeg", data: "cGFnZQ==", name: `${name} (page 1)` },
    ],
    pageCount: pdfText.pages,
  })),
}));

const REPORT_TEXT = [
  "Northwind Diagnostics",
  "Patient Name: Jane Doe DOB: 04/12/1980 MRN: 00451234 Collected: 2026-03-01",
  ...Array.from({ length: 12 }, (_, i) => `Marker ${i} ${10 + i} mg/dL 5-50`),
].join("\n");

const pdf = (name = "Jane_Doe_bloods.pdf") =>
  new File([new Uint8Array([37, 80, 68, 70])], name, { type: "application/pdf" });
const photo = () => new File([new Uint8Array([1, 2, 3])], "Jane_Doe.jpg", { type: "image/jpeg" });

beforeEach(() => {
  pdfText.value = "";
  pdfText.pages = 1;
});

describe("prepareUpload privacy", () => {
  it("sends only redacted text for a text PDF when redaction is on", async () => {
    pdfText.value = REPORT_TEXT;
    const upload = await prepareUpload(pdf(), { redact: true, providerSupportsPdf: true });
    expect(upload.content.kind).toBe("text");
    if (upload.content.kind !== "text") return;
    expect(upload.content.text).not.toContain("Jane");
    expect(upload.content.text).not.toContain("04/12/1980");
    expect(upload.content.text).not.toContain("00451234");
    expect(upload.content.text).toContain(REDACTED);
    expect(upload.content.text).toContain("Collected: 2026-03-01");
    expect(upload.redactedCount).toBeGreaterThanOrEqual(3);
    expect(upload.notices).toEqual([]);
  });

  it("warns, and never sends the file name, when a photo can't be redacted", async () => {
    const upload = await prepareUpload(photo(), { redact: true, providerSupportsPdf: true });
    expect(upload.notices).toEqual([UNREDACTED_PHOTO_NOTICE]);
    expect(upload.content.kind).toBe("attachments");
    if (upload.content.kind !== "attachments") return;
    expect(upload.content.attachments.map((a) => a.name)).toEqual([GENERIC_NAME]);
  });

  it("warns when a scanned PDF has to be sent unredacted", async () => {
    pdfText.value = "";
    const upload = await prepareUpload(pdf(), { redact: true, providerSupportsPdf: true });
    expect(upload.notices).toEqual([UNREDACTED_SCAN_NOTICE]);
    if (upload.content.kind !== "attachments") throw new Error("expected attachments");
    expect(upload.content.attachments[0]).toMatchObject({ kind: "pdf", name: "lab-report.pdf" });
  });

  it("never names rendered pages after the uploaded file", async () => {
    const upload = await prepareUpload(pdf(), { redact: false, providerSupportsPdf: false });
    if (upload.content.kind !== "attachments") throw new Error("expected attachments");
    for (const a of upload.content.attachments) expect(a.name).not.toContain("Jane");
  });

  it("says so when redaction found nothing to remove", async () => {
    pdfText.value = REPORT_TEXT.replace(/^Patient Name.*$/m, "Hospital General");
    const upload = await prepareUpload(pdf(), { redact: true, providerSupportsPdf: true });
    expect(upload.redactedCount).toBe(0);
    expect(upload.notices).toEqual([NO_IDENTIFIERS_NOTICE]);
  });

  it("does not warn about redaction when the user turned it off", async () => {
    const upload = await prepareUpload(photo(), { redact: false, providerSupportsPdf: true });
    expect(upload.notices).toEqual([]);
  });
});

describe("prepareUpload limits and page caps", () => {
  it("warns when only the first pages of a long PDF were read", async () => {
    pdfText.value = REPORT_TEXT;
    pdfText.pages = 45;
    const upload = await prepareUpload(pdf(), { redact: false, providerSupportsPdf: false });
    expect(upload.notices).toContain(truncatedTextNotice(30, 45));
  });

  it("warns when a scan is rendered to only the first pages for Ollama", async () => {
    pdfText.pages = 9;
    const upload = await prepareUpload(pdf(), {
      redact: false,
      providerSupportsPdf: false,
      providerId: "ollama",
    });
    expect(upload.notices).toContain(renderedPagesNotice(1, 9));
  });

  it("sends several photos as pages of one report, never with their file names", async () => {
    const upload = await prepareUpload([photo(), photo()], {
      redact: true,
      providerSupportsPdf: true,
    });
    if (upload.content.kind !== "attachments") throw new Error("expected attachments");
    expect(upload.content.attachments.map((a) => a.name)).toEqual([
      "lab-report (page 1)",
      "lab-report (page 2)",
    ]);
    expect(upload.fileName).toBe("Jane_Doe.jpg (+1 more)");
  });

  it("validates multi-file selections", () => {
    expect(validateSelection([])).toMatch(/Choose a file/);
    expect(validateSelection([pdf(), photo()])).toMatch(/not both/);
    expect(validateSelection(Array.from({ length: 9 }, photo))).toMatch(/at most 8/);
    expect(validateSelection([photo(), photo()])).toBeNull();
  });
});
