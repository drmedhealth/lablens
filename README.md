# LabLens

**Understand your blood test in plain language.** LabLens is an open-source, privacy-first AI
lab report interpreter. Upload a blood-test PDF or photo and it extracts every marker, flags
what's out of range, explains it simply, charts trends across reports, and drafts questions
for your doctor. It runs entirely in your browser with **your own AI key**.

> [!IMPORTANT]
> **Educational only, not a diagnosis.** LabLens does not provide medical advice. Reference
> ranges vary between labs, and results must be interpreted by a qualified healthcare
> professional who knows your history. If you feel unwell, contact a clinician or emergency
> services.

**Live app:** <https://lablens.org>

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/drmedhealth/lablens)
[![CI](https://github.com/drmedhealth/lablens/actions/workflows/ci.yml/badge.svg)](https://github.com/drmedhealth/lablens/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-0b7285)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/hero-light.png" />
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/hero-dark.png" />
  <img alt="LabLens home page: the headline and the translucent 3D body with liver, heart and kidneys glowing for flagged markers in the sample report" src="docs/screenshots/hero-dark.png" />
</picture>

| Results (demo report)                                                                                                             | Explanations                                                                                                                | Trends                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| ![Results table for the sample report with status badges and range-position bars (dark theme)](docs/screenshots/results-dark.png) | ![Plain-language explanations for LDL cholesterol and triglycerides (light theme)](docs/screenshots/explanations-light.png) | ![Trend chart for ALT across three reports with the reference band (light theme)](docs/screenshots/trends-light.png) |

| On a phone                                                                                     | Support                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| ![Demo results as stacked cards at 390 px wide (dark theme)](docs/screenshots/mobile-dark.png) | ![Support page with GitHub Sponsors, Ko-fi and crypto addresses (light theme)](docs/screenshots/support-light.png) |

---

## Features

- **Extraction from PDFs and photos.** A vision-capable LLM returns every marker (name, value,
  unit, reference range, flag) as JSON that is repaired and validated with zod. Several photos
  of one report (up to 8 pages) are read in a single request.
- **Check and correct.** Fix any misread value, unit, range or flag; status is recalculated and
  the marker is marked as edited by you. Missing or ambiguous report dates are flagged
  ("Date guessed: please confirm") and editable. Duplicate uploads are detected.
- **Results table.** Low, normal and high status with severity colouring, an icon and a text
  label, plus a range-position bar, search, an out-of-range filter and organ filters. Stacked
  cards on phones. Qualitative results (Positive/Reactive/Detected) are flagged.
- **Units.** Show values as reported, in SI or in conventional units (glucose, cholesterol,
  triglycerides, creatinine, urea/BUN, HbA1c, vitamin D, haemoglobin, uric acid, calcium,
  bilirubin). Trends combine labs that use different units.
- **Optional profile.** Sex and age add typical adult ranges when a lab prints none, always
  labelled "typical range, not from your lab". Height and weight in Imperial or Metric (by
  locale until you choose) stay on your device.
- **Plain-language explanations.** What each abnormal marker measures, common causes and
  lifestyle factors. The overview streams in live, in English, Spanish, Hindi, French, German,
  Portuguese, Arabic or Chinese. An offline reference library (English) covers about 30 common
  markers when no key is set.
- **Trends.** Each report is stored locally in IndexedDB by collection date. Markers that appear
  in several reports get an accessible chart with the reference band, a crosshair tooltip,
  keyboard navigation and a table view.
- **Questions for your doctor.** Generated for your results. Copy them, download a Markdown
  summary, print or save as PDF, or share an encrypted, password-protected `.lablens` file.
- **Your data, your control.** Back up and restore everything except API keys, delete all your
  data in one step, and undo report deletions.
- **Works offline.** A small service worker caches the app shell (never AI requests).
- **Demo mode.** Three bundled, dated sample reports, so everything works without uploading.
- **3D body.** A procedural, translucent body whose liver, kidneys, heart, thyroid, pancreas and
  blood cells glow for abnormal markers. Click an organ to filter results. Quality adapts to the
  frame rate, and the scene respects reduced motion.
- **Polish.** Light, dark and system themes without a flash of the wrong theme; a Ctrl/Cmd+K
  command palette; toasts; skeletons; error boundaries; mobile layouts; WCAG AA contrast;
  full keyboard support.

## Bring your own key (BYOK)

LabLens has **no backend**. You paste your own key in **Settings**, and the browser calls the
provider directly.

| Provider                | Default model               | PDF input         | Notes                                                                     |
| ----------------------- | --------------------------- | ----------------- | ------------------------------------------------------------------------- |
| **Anthropic** (default) | `claude-opus-5-5`           | Native            | Official SDK; structured outputs, streaming, server-side refusal fallback |
| OpenAI                  | `gpt-5.5`                   | Native            | Chat Completions with strict `json_schema`                                |
| Google Gemini           | `gemini-3.8-flash`          | Native            | `generateContent` with a JSON response schema                             |
| OpenRouter              | `anthropic/claude-opus-5.5` | Native            | One key, many models; pick a vision-capable one                           |
| Ollama (local)          | `llama3.2-vision`           | Converted locally | Fully offline; configurable base URL                                      |

Pick a model from the **Model** dropdown (for example Claude Sonnet or Haiku for lower cost, or
`gpt-5.4-mini`, `gemini-3.5-flash-lite`), or choose **Custom model…** to enter any vision-capable
model id your provider offers. Use **Test connection** to verify a key and model, **Remove saved
key** for one provider, or **Clear all keys** to wipe everything.

### How keys are stored

Keys are encrypted with **AES-GCM (256-bit)** using a **non-extractable device key** generated
by Web Crypto and kept in IndexedDB. Only the ciphertext is written to `localStorage`. Clearing
keys also destroys the device key. Details and limitations are in [SECURITY.md](SECURITY.md).

## Privacy model

- **Local-first.** Files are processed in your browser, and reports are saved only in your
  browser's IndexedDB. Delete one or all of them at any time.
- **On-device redaction.** With "Try to remove identifiers (best-effort)" on (the default), text
  PDFs are read with pdf.js, labelled identifiers (English plus common Spanish, Portuguese,
  French, German, Italian and Hindi labels) are stripped locally, and **only the redacted text
  is sent**. It can miss identifiers and tells you when it found none. Photos and scanned PDFs
  can't be redacted locally; LabLens says so, and the extraction schema has no fields for
  identifiers.
- **Minimal explanation requests.** Only structured marker data (name, value, unit, range,
  status), your chosen language and, if set, your sex and age band are sent, never the file.
- **No analytics, trackers or cookies.** See the [privacy page](https://lablens.org/privacy).
- **Strict CSP.** In production the network is limited to the provider APIs and localhost
  Ollama (`render.yaml`).

See the [threat model](docs/ARCHITECTURE.md#privacy-and-threat-model).

## Quick start

Requirements: **Node.js 22+** and npm 10+.

```bash
git clone https://github.com/drmedhealth/lablens.git
cd lablens
npm install
npm run dev
```

Open <http://localhost:3000>, click **Explore the demo**, then open **Settings** to add a key
and upload your own report.

```bash
npm run build      # static export to ./out (+ out/sw.js, the per-build service worker)
npm run preview    # serve ./out on http://localhost:4173
npm test           # unit tests (Vitest)
npm run test:e2e   # Playwright smoke tests (after `npx playwright install chromium` and a build)
```

No environment variables are required. Canonical, OpenGraph, sitemap and robots URLs default
to <https://lablens.org>; set `NEXT_PUBLIC_SITE_URL` to override them (production builds ignore
localhost values).

## Provider setup

### Anthropic (default)

1. Create a key at <https://platform.claude.com/settings/keys>.
2. Open **Settings**, choose Anthropic, paste the key, click **Save key**, then **Test connection**.

LabLens uses `claude-opus-5-5` with structured outputs (`output_config.format`), explicit
`effort`, streaming, and server-side refusal fallback. Browser access uses the SDK's
`dangerouslyAllowBrowser` option, which is safe here because the key is your own and never
leaves your browser except to call Anthropic.

### OpenAI, Gemini, OpenRouter

Create a key ([OpenAI](https://platform.openai.com/api-keys),
[Google AI Studio](https://aistudio.google.com/apikey),
[OpenRouter](https://openrouter.ai/settings/keys)), choose the provider in Settings, and
paste it. Pick a **vision-capable** model.

### Ollama (local, fully offline)

1. Install [Ollama](https://ollama.com) and pull a vision model:
   ```bash
   ollama pull llama3.2-vision
   ```
2. Allow the LabLens origin to call Ollama from the browser with `OLLAMA_ORIGINS`:
   ```bash
   # macOS / Linux
   OLLAMA_ORIGINS="http://localhost:3000,https://lablens.org" ollama serve

   # Windows (PowerShell): set it, then restart Ollama
   setx OLLAMA_ORIGINS "http://localhost:3000,https://lablens.org"
   ```
   On macOS with the desktop app, use `launchctl setenv OLLAMA_ORIGINS "…"` and restart Ollama.
3. In Settings, choose **Ollama**, keep the base URL `http://localhost:11434` (or change it),
   then click **Test connection**.

PDFs are converted locally for Ollama: their text layer is sent, or the first four pages are
rendered as images. The production CSP allows `localhost:11434` and `127.0.0.1:11434`. If you
use another host, add it to `connect-src` in `render.yaml`.

## Deploy

### Render (recommended)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/drmedhealth/lablens)

The repo includes a [`render.yaml`](render.yaml) Blueprint for a **Static Site**:

- Build: `npm ci && npm run build`. Publish: `./out`.
- Security headers: CSP, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`,
  HSTS, and long-lived caching for hashed assets.
- `NEXT_PUBLIC_SITE_URL` is set to `https://lablens.org`; clean URLs for `/privacy`, `/terms`
  and `/support` are rewrites, and `sw.js` is served with `no-cache`.

#### Custom domain (lablens.org, registered at Hostinger)

1. In Render: open the static site > **Settings > Custom Domains** and add `lablens.org` and
   `www.lablens.org` (the Blueprint lists both). Render shows the DNS targets and redirects
   `www` to the apex automatically once both are verified.
2. In Hostinger: **Domains > DNS / Nameservers > DNS records**:
   - Apex `@`: an `ALIAS`/`ANAME` record to your Render host (`<service>.onrender.com`) if
     offered; otherwise an `A` record to the IP address Render shows for apex domains. Remove
     any other `A`/`AAAA` records on `@`.
   - `www`: a `CNAME` to `<service>.onrender.com`.
3. Back in Render, click **Verify**. Render issues TLS certificates automatically.

### Anywhere else

`npm run build` produces a plain static site in `out/` that you can host on any static host.
Copy the headers from `render.yaml` into your host's configuration.

## Architecture

```mermaid
flowchart LR
  User((User)) --> UI[Next.js static UI]
  UI --> Store[zustand stores]
  Store --> Prep[On-device prep<br/>pdf.js · redaction · resize]
  Store --> AI[Provider abstraction<br/>generateJSON · streamText]
  AI --> Valid[JSON repair + zod]
  Store --> IDB[(IndexedDB<br/>reports + device key)]
  AI -->|your key| Anthropic & OpenAI & Gemini & OpenRouter
  AI -->|localhost| Ollama
```

Tech stack: Next.js 16 (App Router, static export), TypeScript (strict), Tailwind CSS v4,
zustand, zod, three.js with React Three Fiber, drei and postprocessing, Framer Motion, cmdk,
sonner, pdf.js, and Vitest with Playwright.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the folder structure, pipeline, provider
matrix and threat model.

## Roadmap

- [x] Unit conversion (SI ↔ conventional) so trends can combine labs
- [x] Typical adult ranges (by sex) where the lab doesn't print one
- [x] Encrypted, password-protected export and import of reports
- [x] Explanations in several languages
- [x] PWA with offline caching of the app shell
- [ ] Per-marker trend annotations (medication changes, fasting state)
- [ ] Translations (i18n) for the app interface itself
- [ ] Optional on-device OCR for redacting photos before sending

## Support the project

LabLens is free and open source, and you use your own AI key. If it helped you, donations help
pay for hosting and development. Thank you, and no pressure.

- [GitHub Sponsors](https://github.com/sponsors/drmedhealth)
- [Ko-fi](https://ko-fi.com/drnileshlp)
- [Buy Me a Coffee](https://buymeacoffee.com/drnileshlp)
- **Bitcoin (BTC, native SegWit):** `bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t`
- **Ethereum (ETH, Ethereum mainnet only):** `0xDaE66ac4dB7FF14EE7ceEEBaAa6d5a916fB30E0d`

> [!WARNING]
> Only send to the addresses shown on the official site (<https://lablens.org/support>) or this
> official GitHub repo (<https://github.com/drmedhealth/lablens>). Forks may change them.

Starring the repo, reporting bugs and sharing LabLens help too.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as described in
[SECURITY.md](SECURITY.md).

## Disclaimer

LabLens is provided for **educational purposes only**. It is not a medical device, and it does
not diagnose, treat, cure or prevent any disease. AI models can make mistakes, including
misreading values from a photo. Always check extracted values against your original report, and
discuss your results with a qualified healthcare professional. Never delay seeking medical
advice because of something you read in LabLens.

See also the [privacy policy](https://lablens.org/privacy) and
[terms of use and accessibility statement](https://lablens.org/terms).

## License

[MIT](LICENSE) © LabLens contributors. Developed by Dr. Nilesh Panchal.
