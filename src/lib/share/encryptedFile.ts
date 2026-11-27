import { z } from "zod";

/**
 * Password-protected `.lablens` files for sharing reports (e.g. with a doctor).
 *
 * - Key derivation: PBKDF2-HMAC-SHA-256 with a random 16-byte salt and 600,000
 *   iterations (OWASP 2023 guidance), producing a 256-bit AES key.
 * - Encryption: AES-256-GCM with a random 12-byte IV; GCM's tag detects a wrong
 *   password or any tampering.
 * Everything runs in the browser with Web Crypto. The password is never stored.
 */
export const ENCRYPTED_FORMAT = "lablens-encrypted";
export const ENCRYPTED_VERSION = 1;
export const ENCRYPTED_EXTENSION = ".lablens";
export const DEFAULT_ITERATIONS = 600_000;
export const MIN_PASSWORD_LENGTH = 8;

const EncryptedFileSchema = z.object({
  format: z.literal(ENCRYPTED_FORMAT),
  version: z.literal(ENCRYPTED_VERSION),
  kdf: z.object({
    name: z.literal("PBKDF2"),
    hash: z.literal("SHA-256"),
    iterations: z.number().int().min(100_000).max(10_000_000),
    salt: z.string().min(1),
  }),
  cipher: z.object({ name: z.literal("AES-GCM"), iv: z.string().min(1) }),
  data: z.string().min(1),
});
export type EncryptedFile = z.infer<typeof EncryptedFileSchema>;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function passwordProblem(password: string, confirm?: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (confirm !== undefined && confirm !== password) return "The passwords don't match.";
  return null;
}

/** Encrypts text with a password and returns the `.lablens` file contents (JSON). */
export async function encryptText(
  plaintext: string,
  password: string,
  iterations = DEFAULT_ITERATIONS,
): Promise<string> {
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  const file: EncryptedFile = {
    format: ENCRYPTED_FORMAT,
    version: ENCRYPTED_VERSION,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: toBase64(salt) },
    cipher: { name: "AES-GCM", iv: toBase64(iv) },
    data: toBase64(new Uint8Array(ciphertext)),
  };
  return JSON.stringify(file);
}

/** True when a file's text looks like an encrypted `.lablens` file. */
export function isEncryptedFile(text: string): boolean {
  try {
    const raw: unknown = JSON.parse(text);
    return Boolean(
      raw && typeof raw === "object" && (raw as { format?: unknown }).format === ENCRYPTED_FORMAT,
    );
  } catch {
    return false;
  }
}

/** Decrypts a `.lablens` file. Throws a friendly error for a wrong password or damaged file. */
export async function decryptText(fileText: string, password: string): Promise<string> {
  let parsed: EncryptedFile;
  try {
    parsed = EncryptedFileSchema.parse(JSON.parse(fileText));
  } catch {
    throw new Error("This isn't a valid LabLens encrypted file.");
  }
  try {
    const key = await deriveKey(password, fromBase64(parsed.kdf.salt), parsed.kdf.iterations);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(parsed.cipher.iv) },
      key,
      fromBase64(parsed.data),
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error("Wrong password, or the file is damaged.");
  }
}
