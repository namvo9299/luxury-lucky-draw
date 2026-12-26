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
- Colors/fonts only via theme tokens in `src/index.css` (`canvas, surface, fg, muted, line, primary, danger, success`; accents `sun, aqua, coral` as fills only); radii `rounded-control`/`rounded-card`; no new UI libraries.
- UI must work from 360px: `useCompactLayout` (<1024px), `RecordList` instead of tables, `DialogActions` for form buttons in dialogs.
- Tests co-located as `*.test.ts(x)`; e2e in `e2e/`.
- When adding or moving files, update `filemap.md`.

## Docs
- `docs/SPEC.md` — architecture, data model, rules, design system
- `docs/PLAN.md` — task list and status
- `filemap.md` — file index

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
