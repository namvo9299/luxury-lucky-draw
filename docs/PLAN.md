# Plan

Status legend: [ ] pending · [x] accepted. Waves: {1} → {2,3} → {4,5} → {6,7,8,9} → {10}.
Page tasks (6–9) touch only their own `pages/`, `components/<area>/`, `i18n/{en,vi}/<area>.ts` files, plus tests.

1. [ ] **Scaffold** (light) — Vite + React 19 + TS strict, Tailwind v4 theme tokens (SPEC §9), fonts, all deps (SPEC §2), Vitest (jsdom, setup with jest-dom + fake-indexeddb/auto), Playwright config (chromium, webServer = `npm run dev`), ESLint flat config, scripts `dev build preview test test:watch test:e2e lint typecheck`. Folder skeleton (SPEC §3) with `.gitkeep`. Verify: all scripts run green on an empty smoke test.
2. [ ] **Domain core** (careful) — SPEC §4–6: types, utils (ids, dates, normalize), rng, eligibility, engine, commands, audit, migrations. Exhaustive tests. Verify: `npm test`, `npm run typecheck`.
3. [ ] **Design system, shell, i18n** (medium) — SPEC §9, §11: primitives in `components/common`, `components/layout` (AppLayout, Sidebar, PageHeader), hash router with all routes and placeholder pages, `ParticleBackground`, i18n provider + all namespace files (common, nav filled; others stubbed). Verify: renders, tests for router + i18n.
4. [ ] **Store and persistence** (careful) — SPEC §7. Verify: fake-indexeddb tests (restore after reload, winner saved before resolve, undo persisted, reset, backup roundtrip incl. images, migration of v1).
5. [ ] **Excel services** (medium) — SPEC §8 incl. exports + sample data. Verify: unit tests with generated workbooks.
6. [ ] **Participants page and import** (medium) — import wizard, list, search, filter, details, CRUD, template download.
7. [ ] **Prizes page** (medium) — CRUD, image, eligibility, enable, reorder, status/remaining, set current.
8. [ ] **Lucky draw stage** (careful) — stage + operator panel, state machine, roulette, reveal, confetti, sound, fullscreen, hotkeys, warnings, refresh safety.
9. [ ] **Winners, dashboard, settings** (medium) — history, undo/reset, audit, exports, dashboard, settings, backup, demo data.
10. [ ] **E2E and README** (medium) — Playwright flows, README, `public/samples/`.
