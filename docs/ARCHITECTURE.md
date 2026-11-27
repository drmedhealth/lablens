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
  app/                  App Router entry: layout, page, metadata (OG image, icons, sitemap, robots, manifest)
  components/
    layout/             Header, Footer, Logo, ThemeToggle
    providers/          AppProviders (theme, motion, toasts, client bootstrap)
    ui/                 Accessible primitives: Button, Card, Drawer (<dialog>), Tabs, SegmentedControl, Switch, …
  features/
    analysis/           Upload panel + lib (file validation, PDF/image prep, prompts, pipeline)
    command/            Ctrl/Cmd+K command palette and global shortcuts
    export/             Doctor questions, Markdown export, print-only summary
    hero/               Hero and 3D body scene (anatomy data, palettes, adaptive quality)
    insights/           Explanations panel (streamed overview + per-marker cards)
    marketing/          "How it works" and privacy sections
    report/             Results table and summary stats
    settings/           BYOK settings drawer
    trends/             Trend list and SVG chart (+ chart geometry)
    workspace/          Workspace layout, tabs and report history
  hooks/                Small client hooks (hotkeys, element width, isClient)
  lib/
    ai/                 Provider abstraction, one adapter per provider, retry, errors, JSON, streams
    config/             Site metadata
    crypto/             Encrypted API key store (Web Crypto AES-GCM)
    db/                 IndexedDB wrapper and report repository
    domain/             schemas.ts (all zod schemas/types), catalogue, status, normalise,
                        organs, trends, insights, redaction, summary, demo data loader
    utils/              Formatting and class-name helpers
  stores/               zustand stores
  data/                 Bundled sample reports (demo mode)
  test/                 Test setup and fetch mocks
e2e/                    Playwright smoke tests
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
- **`ReportInsightsSchema`** holds explanations, doctor questions and their source
  (`ai` or the offline `reference` library).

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
  U->>UI: drop PDF / photo
  UI->>S: analyzeFile(file)
  S->>S: decrypt key (keyStore), create provider
  S->>P: validate, extract PDF text, redact or render pages
  P-->>S: text or attachments + privacy notices
  S->>L: generateJSON(ExtractionSchema)
  L-->>S: validated extraction
  S->>S: normalise → LabReport (+ reference insights)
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

Every request is cancellable through an `AbortController` owned by the store.

## Privacy and threat model

| Asset             | Where it lives                                                                 | Leaves the device?                                                           |
| ----------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| API keys          | `localStorage`, AES-GCM encrypted with a non-extractable IndexedDB `CryptoKey` | Only to the chosen provider, as the auth header                              |
| Uploaded files    | Memory during analysis                                                         | To the chosen provider only: redacted text when possible, otherwise the file |
| Extracted reports | IndexedDB (`lablens` › `reports`)                                              | Never; explanation requests send structured marker data only                 |
| Settings          | `localStorage` (`lablens.settings.v1`)                                         | Never                                                                        |

Threats considered:

- **A LabLens server is compromised:** not applicable, because there is none. The static host
  only serves files.
- **XSS or a malicious dependency:** mitigated by a strict CSP (`connect-src` allow-list in
  `render.yaml`), no `dangerouslySetInnerHTML`, and model output rendered as text. Code running
  in-origin could still use the device key; see `SECURITY.md`.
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

## Testing

- **Unit (Vitest):** domain logic, schemas, redaction, trends, JSON repair, retry, errors,
  stream readers, every provider adapter (mocked `fetch` / fake Anthropic client), the crypto
  key store and IndexedDB repository (`fake-indexeddb`), settings persistence, and key UI
  components (React Testing Library).
- **E2E (Playwright):** smoke tests against the static export: home, demo, settings, theme
  and command palette.
