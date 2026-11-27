import { describe, expect, it } from "vitest";

import { buildBackup, parseBackup } from "@/lib/backup/backup";
import { buildDemoReports } from "@/lib/domain/demo";

import { decryptText, encryptText, isEncryptedFile, passwordProblem } from "./encryptedFile";

// Fewer iterations keep the tests fast; production uses DEFAULT_ITERATIONS.
const FAST = 100_000;

describe("encrypted .lablens files", () => {
  it("round-trips a report with the right password and hides the content", async () => {
    const report = { ...buildDemoReports()[0]!, source: "upload" as const };
    const plain = JSON.stringify(buildBackup([report], null));
    const file = await encryptText(plain, "correct horse", FAST);

    expect(isEncryptedFile(file)).toBe(true);
    expect(file).not.toContain("ALT");
    expect(file).not.toContain(report.id);
    expect(JSON.parse(file)).toMatchObject({
      format: "lablens-encrypted",
      version: 1,
      kdf: { name: "PBKDF2", hash: "SHA-256", iterations: FAST },
      cipher: { name: "AES-GCM" },
    });

    const parsed = parseBackup(await decryptText(file, "correct horse"));
    expect(parsed.ok && parsed.backup.reports[0]?.id).toBe(report.id);
  });

  it("uses a fresh salt and IV every time", async () => {
    const a = JSON.parse(await encryptText("x", "password1", FAST));
    const b = JSON.parse(await encryptText("x", "password1", FAST));
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
  });

  it("rejects a wrong password, a tampered file and non-files", async () => {
    const file = await encryptText("secret", "password1", FAST);
    await expect(decryptText(file, "password2")).rejects.toThrow(/Wrong password/);
    const tampered = JSON.parse(file);
    tampered.data = tampered.data.slice(0, -4) + "AAAA";
    await expect(decryptText(JSON.stringify(tampered), "password1")).rejects.toThrow(
      /Wrong password|damaged/,
    );
    await expect(decryptText("{}", "password1")).rejects.toThrow(/valid LabLens/);
    expect(isEncryptedFile("not json")).toBe(false);
  });

  it("requires a reasonable password", async () => {
    expect(passwordProblem("short")).toMatch(/at least 8/);
    expect(passwordProblem("longenough", "different")).toMatch(/don't match/);
    expect(passwordProblem("longenough", "longenough")).toBeNull();
    await expect(encryptText("x", "short", FAST)).rejects.toThrow();
  });
});
