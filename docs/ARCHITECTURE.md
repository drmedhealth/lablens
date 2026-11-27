# LabLens architecture

LabLens is a **static, client-only** Next.js app (App Router, `output: "export"`). There is no
backend: the browser talks directly to the LLM provider the user configures (BYOK), and all
data lives in the browser.

## High-level flow

```mermaid
flowchart LR
  subgraph Browser["User's browser (LabLens origin)"]
    UI["React UI<br/>features/*"] --> Stores["zustand stores<br/>settings · reports · ui"]
    Stores --> Pipeline["analysis pipeline<br/>prepare → extract → normalise → explain"]
    Pipeline --> Prepare["File prep<br/>pdf.js text / page render<br/>image downscale"]
    Prepare --> Redact["On-device PII redaction"]
    Pipeline --> AI["Provider abstraction<br/>lib/ai (generateJSON · streamText)"]
    AI --> Zod["JSON repair + zod validation"]
    Stores --> IDB[("IndexedDB<br/>reports · device CryptoKey")]
    Stores --> LS[("localStorage<br/>settings · encrypted keys")]
    UI --> Scene["3D body<br/>R3F + postprocessing"]
    SW["Service worker<br/>app shell only"] -.-> UI
  end
  AI -- "HTTPS, user's key" --> Anthropic["Anthropic API"]
  AI --> OpenAI["OpenAI API"]
  AI --> Gemini["Gemini API"]
  AI --> OpenRouter["OpenRouter API"]
  AI -- "http://localhost:11434" --> Ollama["Ollama (local)"]
```

## Folder structure

```
src/
  app/                  App Router entry: home, /privacy, /terms, /support, branded 404, metadata
                        (OG image, favicon, icons, sitemap, robots, manifest)
  components/
    layout/             Header (with mobile menu), Footer, PageShell, Logo, ThemeToggle
    providers/          AppProviders (theme, motion, toasts, confirm host, client bootstrap,
                        service worker registration)
    ui/                 Accessible primitives: Button, Card, Dialog and Drawer (<dialog>),
                        ConfirmHost, Tabs (with overflow arrows), SegmentedControl, Switch, …
  features/
    analysis/           Upload panel + lib (file validation, PDF/image prep, prompts, pipeline)
    command/            Ctrl/Cmd+K command palette and global shortcuts
    export/             Doctor questions, Markdown export, print-only summary, encrypted share
    hero/               Hero and 3D body scene (anatomy data, palettes, adaptive quality)
    insights/           Explanations panel (streamed overview + per-marker cards)
    marketing/          "How it works" and privacy sections
    onboarding/         Dismissible three-step getting-started guide
    report/             Results table/cards, marker correction dialog, report date, unit toggle
    settings/           BYOK settings drawer, profile, explanation language, backup/restore
    support/            Copy button and build-time QR codes for /support
    trends/             Trend list and SVG chart (+ chart geometry)
    workspace/          Workspace layout, tabs and report history
  hooks/                Small client hooks (hotkeys, element width, isClient)
  lib/
    ai/                 Provider abstraction, one adapter per provider, retry, errors, JSON, streams
    backup/             Versioned backup/restore and "Delete all my data"
    config/             Site metadata (production URL, repo links)
    crypto/             Encrypted API key store (Web Crypto AES-GCM)
    db/                 IndexedDB wrapper and report repository
    domain/             schemas.ts (all zod schemas/types), settings, languages, catalogue,
                        status (incl. qualitative results), normalise, edit, duplicates,
                        units (SI/conventional), typicalRanges, organs, trends, insights,
                        redaction, summary, demo data loader
    pwa/                Service worker caching policy (inlined into out/sw.js at build)
    share/              Password-protected .lablens files (PBKDF2 + AES-GCM)
    support.ts          Donation links and crypto addresses (asserted by a test)
    utils/              Formatting and class-name helpers
  stores/               zustand stores
  data/                 Bundled sample reports (demo mode)
  test/                 Test setup and fetch mocks
e2e/                    Playwright smoke tests
scripts/                Static preview server, pdf.js worker copy, favicon/icon generator,
                        service worker builder (postbuild)
```

Pure logic (`src/lib`, `src/features/*/lib`) has no React imports and is covered by unit tests.

## Domain model

All schemas live in `src/lib/domain/schemas.ts`:

- **`ExtractionSchema`** is what the model must return. Every field is required and nullable,
  which keeps it compatible with strict structured-output modes, and it has **no fields for
  patient identifiers**.
- **`LabReportSchema` / `LabMarkerSchema`** are the normalised records stored in IndexedDB.
  `normaliseExtraction()` maps names to the catalogue (`alt`, `ldl`, …), resolves reference
  ranges (from numbers or printed text such as `<200`), and computes `status`
  (low/normal/high/abnormal/unknown) and `severity` (none/mild/moderate/severe, based on
  deviation relative to the range width; critical lab flags escalate to severe).
- **`ReportInsightsSchema`** holds explanations, doctor questions, their source (`ai` or the
  offline `reference` library) and the language they were written in.
- Reports record `dateSource` (`report`, `estimated` when the date was missing or ambiguous
  and the analysis day was used, or `user`), an optional `sourceHash` (SHA-256 of the
  uploaded bytes, for duplicate detection), and each marker records `userEdited` once the
  user corrects it. New fields have zod defaults, so older stored rows still parse.
- **`SettingsSnapshotSchema`** (`lib/domain/settings.ts`) is the single schema for non-secret
  settings, used by persistence and backups. It never contains API keys.

### Status rules

- A numeric value is compared with the printed range (or the lab flag when there's none).
- A non-numeric result without a flag is read as qualitative: Positive/Reactive/Detected is
  abnormal, Negative/Non-reactive/Not detected is normal, unless the printed reference expects
  the opposite. Blood groups are never flagged.
- Corrections recompute status with the same code as fresh extractions.

### Units and typical ranges

- `lib/domain/units.ts` converts SI and conventional units for glucose, total/LDL/HDL
  cholesterol, triglycerides, creatinine, urea/BUN, HbA1c (IFCC-NGSP equation), vitamin D,
  haemoglobin, uric acid, calcium and bilirubin. The display toggle converts values and ranges
  for display only; status comes from the printed values. Trends convert points into one unit,
  and only points that can't be converted are hidden (and counted).
- `lib/domain/typicalRanges.ts` fills a missing printed range with a typical adult range only
  when the user set the optional profile; it's always labelled "typical range, not from your
  lab", and a printed range is never replaced.
- `lib/domain/measurements.ts` handles body measurements (height, weight, temperature) in
  Imperial or Metric, separately from lab units. Values are stored in metric with exact
  factors (1 lb = 0.45359237 kg, 1 in = 2.54 cm). Until the user chooses, the default is
  Imperial for locales in the US, Liberia or Myanmar and Metric otherwise. Height and weight
  never leave the device.

## Provider abstraction (`src/lib/ai`)

```ts
interface LLMProvider {
  generateJSON<T>(req: { schema: ZodType<T>; schemaName; system; messages; signal? }): Promise<T>;
  streamText(req: { system; messages; signal? }): AsyncGenerator<string>;
  testConnection(signal?): Promise<void>;
}
```

Messages carry attachments (`image` or `pdf`, base64). Each adapter implements only
`requestJSON` (raw text), `streamText` and `testConnection`. `defineProvider()` adds:

1. zod → JSON Schema conversion (`z.toJSONSchema`)
2. retry with exponential backoff and jitter for 429/5xx/network errors (honours `Retry-After`)
3. JSON extraction and repair (code fences, trailing commas, truncated brackets)
4. zod validation with **one re-ask** that feeds validation errors back to the model (the
   conversation always ends on a user turn, so there is no assistant prefill)

### Provider matrix

| Provider            | Transport                                       | Structured output                                       | PDF input                       | Streaming         | Test connection               |
| ------------------- | ----------------------------------------------- | ------------------------------------------------------- | ------------------------------- | ----------------- | ----------------------------- |
| Anthropic (default) | `@anthropic-ai/sdk` (`dangerouslyAllowBrowser`) | `output_config.format` json_schema + `effort: "medium"` | `document` block                | `messages.stream` | `models.retrieve`             |
| OpenAI              | `fetch` `/v1/chat/completions`                  | `response_format` json_schema strict                    | `file` content part             | SSE               | `GET /v1/models/{model}`      |
| Gemini              | `fetch` `generateContent`                       | `responseMimeType` + `responseJsonSchema`               | `inlineData`                    | SSE (`alt=sse`)   | `GET /v1beta/models/{model}`  |
| OpenRouter          | `fetch` (OpenAI-compatible)                     | `response_format` json_schema                           | `file` content part             | SSE               | `GET /api/v1/key`             |
| Ollama              | `fetch` `/api/chat`                             | `format: <JSON schema>`                                 | converted to text / page images | NDJSON            | `GET /api/tags` + model check |

### Anthropic specifics (`claude-opus-5-5`)

Following the Claude API guidance bundled with the project tooling:

- `thinking` is omitted (adaptive thinking is always on); no `budget_tokens`, no
  `temperature`/`top_p`/`top_k`, no assistant prefill, no forced `tool_choice`.
- JSON uses structured outputs via `output_config.format`, with `output_config.effort` set
  explicitly.
- Requests use the beta Messages API with `betas: ["server-side-fallback-2026-07-01"]` and
  `fallbacks: "default"` for server-side refusal fallback.
- Responses are streamed (`messages.stream` + `finalMessage()`), and `stop_reason` is checked
  before content is read: `refusal` and `max_tokens` become typed errors.
- SDK errors are mapped with the SDK's typed classes (`AuthenticationError`,
  `RateLimitError`, …) to `ProviderError` kinds with actionable hints.

## Analysis pipeline

```mermaid
sequenceDiagram
  participant U as User
  participant UI as UploadPanel
  participant S as reportStore
  participant P as prepareUpload
  participant L as LLM provider
  participant DB as IndexedDB
  U->>UI: drop a PDF or several photos
  UI->>S: analyzeFile(files)
  S->>S: SHA-256 of the files; same file saved before? ask before calling the provider
  S->>S: decrypt key (keyStore), create provider
  S->>P: validate, extract PDF text, redact or render pages, check provider size limit
  P-->>S: text or attachments + notices (privacy, page caps)
  S->>L: generateJSON(ExtractionSchema)
  L-->>S: validated extraction
  S->>S: normalise → LabReport (+ reference insights); same date and results? ask
  S->>DB: saveReport
  U->>UI: "Generate AI explanations"
  S->>L: streamText(overview) ∥ generateJSON(InsightsResponseSchema)
  L-->>UI: streamed overview, then marker explanations and questions
```

PDF strategy (`planPdfStrategy`):

| Redaction | Text layer | Provider reads PDFs | Sent                           |
| --------- | ---------- | ------------------- | ------------------------------ |
| on        | yes        | any                 | redacted text only             |
| any       | no (scan)  | yes                 | the PDF, with a privacy notice |
| off       | yes        | yes                 | the PDF                        |
| any       | yes        | no (Ollama)         | text                           |
| any       | no         | no                  | first 4 pages rendered as JPEG |

Long PDFs: only the first 30 pages' text is read. Both caps show a notice. Uploads larger than
the provider's per-request limit (about 19 MB encoded for Gemini and OpenRouter, 31 MB for
Anthropic and OpenAI) fail early with a clear message. Several photos are sent as consecutive
pages of one report in a single request.

The upload analysis and the explanation job each have their own `AbortController` and cancel
action, so one never cancels the other. Explanations use the chosen language and, if set, the
user's sex and an age band (never the exact age).

## Privacy and threat model

| Asset             | Where it lives                                                                 | Leaves the device?                                                           |
| ----------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| API keys          | `localStorage`, AES-GCM encrypted with a non-extractable IndexedDB `CryptoKey` | Only to the chosen provider, as the auth header                              |
| Uploaded files    | Memory during analysis                                                         | To the chosen provider only: redacted text when possible, otherwise the file |
| Extracted reports | IndexedDB (`lablens` › `reports`)                                              | Never; explanation requests send structured marker data only                 |
| Settings          | `localStorage` (`lablens.settings.v1`)                                         | Never (language and optional sex/age band go into explanation prompts)       |
| App shell         | Cache Storage (`lablens-shell-<version>`), via the service worker              | Never; provider requests and responses are never cached                      |
| Backups / shares  | Files the user downloads (`.json`, or `.lablens` encrypted with a password)    | Only where the user puts them                                                |

Threats considered:

- **A LabLens server is compromised:** not applicable, because there is none. The static host
  only serves files.
- **XSS or a malicious dependency:** mitigated by a strict CSP (`connect-src` allow-list in
  `render.yaml`) and model output rendered as text. The only `dangerouslySetInnerHTML` renders
  QR-code SVG generated at build time from the constant donation addresses. Code running
  in-origin could still use the device key; see `SECURITY.md`.
- **Tampered donation addresses in a fork:** the addresses are asserted by a unit test, and
  `/support` tells people to use only the official site or repository.
- **Stolen `localStorage` dump:** the ciphertext is useless without the non-extractable device
  key from the same browser profile.
- **PII sent to a provider:** reduced by on-device redaction for text PDFs, an extraction schema
  without identifier fields, and prompts that forbid identifiers. Photos and scans can't be
  redacted locally; the UI says so.
- **Misinterpretation of results:** a persistent disclaimer, calm prompt rules (no diagnosis or
  dosing), and doctor questions that steer users to clinicians.

## 3D scene

`features/hero` builds a stylised translucent body from procedural primitives (spheres,
capsules, cones). The shell uses a small custom shader: one solid colour whose opacity rises at
grazing angles, plus a scan line. Organs (liver, kidneys, heart, thyroid, pancreas) and
instanced blood cells glow according to `computeOrganActivity()`. Bloom comes from
`@react-three/postprocessing`.

Performance:

- The canvas is loaded with `next/dynamic` (`ssr: false`).
- The render loop pauses off-screen (`IntersectionObserver`).
- drei's `PerformanceMonitor` drops "auto" quality to a low profile (no bloom, lower DPR, fewer
  cells) when FPS declines.
- `prefers-reduced-motion` stops animation.
- Quality can be set to Auto, High, Low or Off. Off, missing WebGL, or a render error falls back
  to a flat SVG.

## Theming

Design tokens are CSS variables in `src/app/globals.css`, defined separately for light and
`.dark` and exposed to Tailwind v4 via `@theme inline`. `next-themes` toggles the class (light,
dark or system) and injects a blocking script to prevent a flash of the wrong theme. The 3D
scene uses matching per-theme palettes (`features/hero/lib/palette.ts`). Only solid colours are
used, and CI fails if the word "gradient" appears in `src/`.

## Data ownership

- **Backup/restore** (`lib/backup/backup.ts`): a versioned JSON file (`app`, `version`,
  `exportedAt`, `reports`, `settings`). Imports are validated with zod, migrated from older
  versions (a bare array of reports counts as version 0), previewed, and merged by id or
  replace everything. Anything that looks like a key is stripped.
- **Delete all my data** (`lib/backup/wipe.ts`): deletes the IndexedDB database (reports and
  the device key), LabLens localStorage/sessionStorage entries, Cache Storage and the service
  worker, after a typed confirmation.
- **Destructive actions** use an accessible `alertdialog` (`ConfirmHost`) or an undo toast;
  `window.confirm` is never used.
- **Sharing** (`lib/share/encryptedFile.ts`): `.lablens` files hold a backup of one report,
  encrypted with AES-256-GCM using a key from PBKDF2-SHA-256 (600,000 iterations, random salt
  and IV).

## Offline app shell (PWA)

`scripts/build-sw.mjs` runs after `next build` and writes `out/sw.js`: a version stamped per
build (date plus a hash of the exported files), the precache list, and the policy from
`src/lib/pwa/policy.ts`. Only same-origin GET requests are handled: pages are network-first with
a cached fallback, static assets cache-first. Every other origin, including all AI providers and
Ollama, is bypassed. The worker is registered in production only.

## Testing

- **Unit (Vitest):** domain logic, schemas, redaction, trends, JSON repair, retry, errors,
  stream readers, every provider adapter (mocked `fetch` / fake Anthropic client), the crypto
  key store and IndexedDB repository (`fake-indexeddb`), settings persistence, and key UI
  components (React Testing Library).
- **E2E (Playwright):** smoke tests against the static export: home, demo, settings, theme,
  command palette, /privacy, /terms, /support, the 404 page (noindex), production metadata,
  the getting-started guide, service worker registration and a 390px mobile check.
