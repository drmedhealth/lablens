# Security Policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Use GitHub's
[private vulnerability reporting](https://docs.github.com/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
on this repository ("Security" tab → "Report a vulnerability"). We aim to acknowledge reports
within 72 hours and to ship a fix or mitigation as quickly as the severity requires.

Never include real API keys or real patient data in a report. Use test keys and the bundled
sample data to reproduce issues.

## Supported versions

Only the latest release on `main` receives security fixes.

## How LabLens handles your API keys (BYOK)

LabLens is a **static site with no backend**. There is no LabLens server that could receive,
log or proxy your keys or your lab reports.

| Step          | What happens                                                                                                                                                                                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Device key    | On first use, the browser generates a random **AES-GCM 256-bit** key with Web Crypto (`crypto.subtle.generateKey`). It is created **non-extractable** and stored as a `CryptoKey` object in IndexedDB. Page scripts can ask the browser to encrypt/decrypt with it, but can never read its raw bytes. |
| Saving a key  | The API key is encrypted with a fresh random 96-bit IV. Only `{iv, ciphertext}` is written to `localStorage` (`lablens.apiKeys.v1`).                                                                                                                                                                  |
| Using a key   | It is decrypted in memory only when a request is made, then sent **directly from your browser to the provider you selected** (Anthropic, OpenAI, Google, OpenRouter, or your local Ollama).                                                                                                           |
| Clearing keys | "Clear all keys" removes the ciphertext **and deletes the device key**, so any copy of the old ciphertext becomes unreadable.                                                                                                                                                                         |
| Settings      | Non-secret settings (provider, model, base URL, toggles) are stored in plain `localStorage`. Keys are never part of them; a unit test enforces this.                                                                                                                                                  |

### What this protects against, and what it does not

- ✅ Keys are never sent to or stored by LabLens infrastructure.
- ✅ Copying `localStorage` alone (for example from a backup or another tool) does not reveal keys.
- ✅ A strict Content-Security-Policy (`render.yaml`) limits network requests to the listed
  provider APIs and localhost Ollama, which reduces the impact of injected scripts.
- ⚠️ Malicious code running **in the LabLens origin** (e.g. a compromised dependency or a
  browser extension with page access) could use the device key to decrypt your keys, exactly
  as LabLens itself does. Encryption at rest is defence in depth, not a sandbox.
- ⚠️ Anyone with access to your unlocked browser profile can use LabLens with your keys.
- ⚠️ Provider calls are made with your key and are billed to your account. Prefer keys with
  spend limits, and revoke keys you no longer use.

## Health data

- Uploaded files are processed in the browser. When "Try to remove identifiers (best-effort)"
  is on and a PDF has a text layer, LabLens removes labelled identifiers (name, date of birth,
  IDs; English plus common Spanish, Portuguese, French, German, Italian and Hindi labels)
  on-device and sends only the redacted text. Redaction can miss identifiers; when it finds
  none, the app says so. Photos and scanned PDFs cannot be redacted locally; the model is
  instructed not to return identifiers, and the extraction schema has no fields for them.
- Explanation requests send only structured marker data (names, values, units, ranges, status),
  the chosen explanation language and, if the user set a profile, sex and an age band (never
  the exact age). Optional height and weight stay on the device.
- Saved reports live in your browser's IndexedDB and can be deleted one by one (with undo) or
  all at once. Settings > Your data > Delete all my data wipes IndexedDB, LabLens storage,
  caches and the service worker.
- Backups (`.json`) contain your health data in plain text and never API keys; store them
  safely. Shared `.lablens` files are encrypted with AES-256-GCM using a key derived from your
  password with PBKDF2-SHA-256 (600,000 iterations). Their security depends on the password,
  which should be shared separately.
- The service worker caches only the app's own files. It never handles or caches requests to
  AI providers.

## Donation addresses

The only official donation addresses are those on <https://lablens.org/support> and in this
repository's README. A unit test pins them, but a fork can change both, so always check the
domain.

## Dependencies

Dependencies are pinned in `package-lock.json`, and CI runs on every pull request. Please keep
new runtime dependencies to a minimum and avoid packages that make network calls.
