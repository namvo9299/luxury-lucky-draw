# Plan

Status legend: [ ] pending · [x] accepted. Waves: {1} → {2,3} → {4,5} → {6,7,8,9} → {10} → {11} → {12}.
Page tasks (6–9) touch only their own `pages/`, `components/<area>/`, `i18n/{en,vi}/<area>.ts` files, plus tests.

1. [x] **Scaffold** (light) — Vite + React 19 + TS strict, Tailwind v4 theme tokens (SPEC §9), fonts, all deps (SPEC §2), Vitest (jsdom, setup with jest-dom + fake-indexeddb/auto), Playwright config (chromium, webServer = `npm run dev`), ESLint flat config, scripts `dev build preview test test:watch test:e2e lint typecheck`. Folder skeleton (SPEC §3) with `.gitkeep`. Verify: all scripts run green on an empty smoke test.
2. [x] **Domain core** (careful) — SPEC §4–6: types, utils (ids, dates, normalize), rng, eligibility, engine, commands, audit, migrations. Exhaustive tests. Verify: `npm test`, `npm run typecheck`.
3. [x] **Design system, shell, i18n** (medium) — SPEC §9, §11: primitives in `components/common`, `components/layout` (AppLayout, Sidebar, PageHeader), hash router with all routes and placeholder pages, `ParticleBackground`, i18n provider + all namespace files (common, nav filled; others stubbed). Verify: renders, tests for router + i18n.
4. [x] **Store and persistence** (careful) — SPEC §7. Verify: fake-indexeddb tests (restore after reload, winner saved before resolve, undo persisted, reset, backup roundtrip incl. images, migration of v1).
5. [x] **Excel services** (medium) — SPEC §8 incl. exports + sample data. Verify: unit tests with generated workbooks.
6. [x] **Participants page and import** (medium) — import wizard, list, search, filter, details, CRUD, template download.
7. [x] **Prizes page** (medium) — CRUD, image, eligibility, enable, reorder, status/remaining, set current.
8. [x] **Lucky draw stage** (careful) — stage + operator panel, state machine, roulette, reveal, confetti, sound, fullscreen, hotkeys, warnings, refresh safety.
9. [x] **Winners, dashboard, settings** (medium) — history, undo/reset, audit, exports, dashboard, settings, backup, demo data.
10. [x] **E2E and README** (medium) — Playwright flows, README, `public/samples/`.
11. [x] **Multi-window safety** (careful) — SPEC §7: revision compare-and-swap, BroadcastChannel live sync, conflict handling, all-or-nothing draws across windows, safe image cleanup; toast eviction and English singular forms. Verify: two-store unit tests, `e2e/multi-tab.spec.ts`.
12. [x] **Modern Tech redesign and phone support** (careful) — SPEC §9: new tokens and fonts, `HalfWheel` instead of the roulette, new stage layout, bottom navigation, sheets and record cards from 360px; services, store and stored data unchanged. Verify: wheel geometry and landing tests, `e2e/mobile.spec.ts`.
13. [x] **Spin time, spin music, stage background** (careful) — SPEC §9: 2–30 s spin, built-in or own music, own photo behind the wheel. Verify: `e2e/stage-settings.spec.ts`.
