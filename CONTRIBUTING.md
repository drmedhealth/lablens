# Contributing to LabLens

Thanks for helping! LabLens is a privacy-first, educational tool, so a few principles guide
every change:

1. **Local-first.** No LabLens server may see user files or API keys. All LLM calls go
   directly from the browser to the provider.
2. **Educational, not diagnostic.** Copy and prompts must never diagnose or suggest treatment.
   The disclaimer stays visible wherever results are shown.
3. **Accessible.** WCAG AA contrast in both themes, full keyboard support, and meaning that
   never depends on colour alone.
4. **Solid colours only.** No gradients; use the theme tokens in `src/app/globals.css`.

## Getting started

```bash
git clone <your-fork-url> lablens
cd lablens
npm install          # also installs the Husky pre-commit hook
npm run dev          # http://localhost:3000
```

Requirements: Node.js 20.19+ and npm 10+.

> The repo ships an `.npmrc` with `legacy-peer-deps=true`. A transitive peer cycle in the
> Vite/Vitest tool chain otherwise breaks resolution; it only affects dev tooling.

## Useful scripts

| Script                      | What it does                                       |
| --------------------------- | -------------------------------------------------- |
| `npm run dev`               | Start the dev server                               |
| `npm run build`             | Static export to `out/`                            |
| `npm run preview`           | Serve `out/` locally on port 4173                  |
| `npm run lint` / `lint:fix` | ESLint (zero warnings allowed)                     |
| `npm run typecheck`         | `tsc --noEmit` (strict)                            |
| `npm run format`            | Prettier (with Tailwind class sorting)             |
| `npm test`                  | Vitest unit and component tests                    |
| `npm run test:e2e`          | Playwright smoke tests (run `npm run build` first) |

## Project structure

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). In short:

- `src/lib/` holds pure, framework-free logic (domain, AI adapters, crypto, IndexedDB). Most
  tests live here.
- `src/features/*` holds feature folders (`components/` for UI, `lib/` for feature logic).
- `src/components/ui` holds reusable, accessible primitives.
- `src/stores` holds zustand stores (settings, reports, UI).
- **All domain types and zod schemas are in `src/lib/domain/schemas.ts`.**

## Adding an AI provider

1. Add its id to `PROVIDER_IDS` in `src/lib/domain/schemas.ts`.
2. Add metadata (label, default model, key URL, PDF support) to `src/lib/ai/registry.ts`.
3. Implement `src/lib/ai/providers/<name>.ts` using `defineProvider()`. You only write
   `requestJSON`, `streamText` and `testConnection`; retries, JSON repair and zod validation
   are shared.
4. Wire it into `createProvider()` in `src/lib/ai/index.ts`.
5. Add its API origin to the CSP `connect-src` in `render.yaml`.
6. Add mocked-fetch tests next to the adapter.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
  `docs:`, `refactor:`, `test:`, `chore:` and so on. `CHANGELOG.md` is organised around them.
- The pre-commit hook runs ESLint and Prettier on staged files.
- Fill in the pull request template. For UI changes, include light and dark screenshots.
- **Never commit API keys or real patient data**, including in test fixtures or screenshots.

## Code of Conduct

By participating you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
