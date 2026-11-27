# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), this project
adheres to [Semantic Versioning](https://semver.org/), and commits follow
[Conventional Commits](https://www.conventionalcommits.org/) so entries can be generated
from history (`feat:` → Added, `fix:` → Fixed, `perf:`/`refactor:` → Changed).

## [Unreleased]

## [0.2.0] - 2026-11-27

### Added

- `/privacy`, `/terms` (with an accessibility statement) and `/support` pages, a branded 404
  page (noindex), a real `favicon.ico`, PWA icons and footer links (GitHub, Star on GitHub,
  Report an issue, Privacy, Terms, Support).
- Donations: GitHub Sponsors, Ko-fi, Buy Me a Coffee, and BTC/ETH addresses with locally
  generated QR codes; addresses pinned by a unit test; `.github/FUNDING.yml`.
- Header menu on small screens and a "Star on GitHub" link.
- Backup and restore of reports and settings (never API keys) with validation, migration,
  preview, and merge or replace.
- "Delete all my data" (IndexedDB, storage, caches, service worker) with a typed confirmation;
  accessible confirm dialogs and undo for destructive actions.
- Correct any extracted value, unit, range or flag; status is recalculated and marked as edited.
- "Date guessed: please confirm" warning with an editable report date.
- Duplicate-upload detection (same file, or same date and results).
- SI ↔ conventional unit conversion for 12 common markers, a display-unit toggle, and trends
  that merge convertible units.
- Explanation language: English, Spanish, Hindi, French, German, Portuguese, Arabic, Chinese.
- Optional profile (sex, age) with labelled typical adult ranges when a lab prints none, plus
  height and weight in Imperial or Metric (locale default; stored in metric, kept on device).
- Several photos per report in one extraction.
- Share with your doctor: password-protected `.lablens` files (PBKDF2 + AES-GCM) and import.
- Three-step, dismissible getting-started guide.
- Offline app shell via a per-build service worker that never caches AI provider traffic.

### Changed

- The site URL defaults to https://lablens.org; production metadata never uses localhost.
- Results show as stacked cards on phones, with the report before the upload form.
- Overflowing tabs show arrows and keep the active tab in view.
- The redaction toggle now reads "Try to remove identifiers (best-effort)".
- One prominent disclaimer above the fold (plus the footer) instead of three.
- The low-GPU quality toast shows at most once and never on a first visit.

### Fixed

- Non-Latin marker names (Cyrillic, CJK, Arabic, Devanagari) no longer collapse into one
  trend series or share one explanation.
- Cancelling or starting an upload no longer cancels explanations, and vice versa.
- Missing or ambiguous dates no longer silently become today.
- Redaction recognises common Spanish, Portuguese, French, German, Italian and Hindi labels,
  and says when it found no identifiers.
- Uploads above a provider's request size limit fail early with a clear message; long PDFs
  and Ollama scan rendering warn when pages are skipped.
- Qualitative results (Positive/Reactive/Detected vs Negative/Non-reactive) are rated.
- Trends say how many points were hidden because of an unconvertible unit, and the empty state
  separates "fewer than two reports" from "no shared markers".
- The print summary and Markdown export show units in the Reference column.
- Markdown downloads are no longer cancelled by an early `revokeObjectURL`.
- "Get a Anthropic key" now reads "Get an Anthropic key".
- A file chosen before adding a key is kept and analysed once the key is saved.
- The palette's "Generate AI explanations" opens Settings when there is no key.
- The THREE.Clock deprecation warning from React Three Fiber is no longer logged.

## [0.1.0] - 2026-11-27

### Added

- Lab report extraction from PDFs and photos with a vision-capable LLM, validated with zod.
- Results table with low/normal/high status, severity, range position and organ filters.
- Plain-language explanations of out-of-range markers (AI, or the offline reference library).
- Trend charts across reports stored locally in IndexedDB, keyed by date.
- "Questions to ask your doctor", Markdown export and a print/PDF summary.
- Bundled demo data (three dated sample reports) that works without an API key.
- BYOK providers: Anthropic (default, `claude-opus-5-5`), OpenAI, Google Gemini, OpenRouter, Ollama.
- API keys encrypted with AES-GCM using a non-extractable device key in IndexedDB.
- On-device redaction of names, dates of birth and IDs for text PDFs.
- Interactive 3D body (procedural, no model files) whose organs glow for abnormal markers,
  with adaptive quality, reduced-motion support and a static fallback.
- Light, dark and system themes; command palette (Ctrl/Cmd+K); toasts; skeletons.
- Static export for Render (`render.yaml`) with security headers and a strict CSP.
- Vitest unit tests, Playwright smoke tests, ESLint, Prettier, Husky and GitHub Actions CI.

[Unreleased]: https://github.com/drmedhealth/lablens/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/drmedhealth/lablens/releases/tag/v0.2.0
