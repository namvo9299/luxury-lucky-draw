# Luxury Lucky Draw

Stack: Vite + React 19 + TS strict + Tailwind v4 + Radix + motion + zustand + SheetJS + idb. No backend.

## Commands
- `npm run dev` — dev server (http://localhost:5173)
- `npm run typecheck` · `npm run lint` · `npm test` (Vitest, single run) · `npm run test:e2e` (Playwright) · `npm run build`

## Conventions
- `src/services/**` and `src/types/**` are pure TS: never import React, the store, or the DOM (except `services/storage`, `services/sound`, `services/export/download.ts`).
- Winner selection only via `services/draw` with an injected `Rng`; never `Math.random` for selection. Tests use a seeded RNG from `src/tests`.
- A draw is committed and persisted before any reveal animation runs; animation never decides the winner.
- All UI strings go through `useT(ns)`; add keys to both `src/i18n/en/<ns>.ts` and `src/i18n/vi/<ns>.ts`.
- Colors/fonts only via theme tokens in `src/index.css` (`ink, panel, gold, champagne, gold-dark, fg, muted, line`); small radii (`rounded-sm`); no new UI libraries.
- Tests co-located as `*.test.ts(x)`; e2e in `e2e/`.
- When adding or moving files, update `filemap.md`.

## Docs
- `docs/SPEC.md` — architecture, data model, rules, design system
- `docs/PLAN.md` — task list and status
- `filemap.md` — file index
