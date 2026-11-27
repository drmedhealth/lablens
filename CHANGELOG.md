# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), this project
adheres to [Semantic Versioning](https://semver.org/), and commits follow
[Conventional Commits](https://www.conventionalcommits.org/) so entries can be generated
from history (`feat:` → Added, `fix:` → Fixed, `perf:`/`refactor:` → Changed).

## [Unreleased]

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
