import { beforeEach, describe, expect, it, vi } from "vitest";

import { REDACTED } from "@/lib/domain/redact";

import {
  GENERIC_NAME,
  NO_IDENTIFIERS_NOTICE,
  prepareUpload,
  UNREDACTED_PHOTO_NOTICE,
  UNREDACTED_SCAN_NOTICE,
} from "./prepare";

const pdfText = vi.hoisted(() => ({ value: "" }));

vi.mock("./browserFiles", () => ({
  prepareImage: vi.fn(async (file: File) => ({
    kind: "image",
    mediaType: "image/jpeg",
    data: "aW1n",
    name: file.name,
  })),
  extractPdfText: vi.fn(async () => ({ text: pdfText.value, pageCount: 1 })),
  renderPdfPages: vi.fn(async (_bytes: Uint8Array, name: string) => [
    { kind: "image", mediaType: "image/jpeg", data: "cGFnZQ==", name: `${name} (page 1)` },
  ]),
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
