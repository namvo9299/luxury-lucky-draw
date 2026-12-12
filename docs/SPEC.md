# Luxury Lucky Draw — Specification

Local-only (no backend, no auth) lucky draw web app for corporate events. Premium gala look, correct and reliable draws.

## 1. Goals / non-goals
Goals: Excel participant import with column mapping; multiple prizes with per-prize eligibility; cryptographically random, unbiased draw engine independent of UI; refresh-safe persistence; stage presentation mode with animation + synthesized sound; winner history, undo/reset, Excel exports; EN/VI UI.
Non-goals: multi-user sync, server storage, authentication, external APIs, mobile-first admin (admin works ≥1024px; stage is responsive, optimized for 1920×1080).

## 2. Stack
Vite 8, React 19, TypeScript 6 strict (`noUncheckedIndexedAccess` on), Tailwind CSS v4 (`@tailwindcss/vite`), Radix primitives (dialog, select, switch, slider, dropdown-menu) wrapped as own shadcn-style components, `lucide-react`, `motion` (import from `motion/react`), `zustand`, SheetJS `xlsx` from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, `idb`, `@fontsource/cormorant-garamond` + `@fontsource/be-vietnam-pro`. Tests: Vitest + @testing-library/react + jsdom + fake-indexeddb; Playwright (chromium).

## 3. Architecture
```
src/
  types/            domain types (no React)
  constants/        defaults, schema version, header synonyms
  services/
    draw/           rng.ts, eligibility.ts, engine.ts (planDraw/commitDraw), commands.ts (undo/reset/newEvent), audit.ts
    storage/        db.ts (IndexedDB), repository.ts, migrations.ts, backup.ts, images.ts
    excel/          parse.ts, mapping.ts, validate.ts, template.ts, sample.ts
    export/         exports.ts (participants, winners, by-prize, full results), download.ts
    sound/          soundEngine.ts (Web Audio synthesis)
  store/            zustand store: state + actions calling services; persistence subscription; draw lock
  i18n/             provider, useT(), en/*.ts + vi/*.ts per area namespace
  hooks/            useHotkeys, useFullscreen, useImageUrl, ...
  components/common|layout|dashboard|participants|prizes|lucky-draw|winners|settings
  pages/            DashboardPage, ParticipantsPage, PrizesPage, LuckyDrawPage, WinnersPage, SettingsPage, StagePage
  utils/            ids, dates, strings (normalize), cn
  tests/            shared test utils (fixtures, seeded RNG)
```
Rules: `services/` and `types/` never import React or the store. Components call store actions; business rules live in services. Tests co-located as `*.test.ts(x)` next to the unit; e2e in `e2e/`.

## 4. Data model (`src/types`)
```ts
type ID = string;
interface Participant { id: ID; employeeId?: string; fullName: string; department?: string; email?: string; extra: Record<string,string>; createdAt: string }
// id = `emp:${normalizeEmployeeId(employeeId)}` (trim, uppercase) when employeeId present, else `gen:${uuid}`
type EligibilityRule = 'allow-previous' | 'exclude-previous';
interface Prize { id: ID; name: string; description: string; imageId?: ID; quantity: number; order: number; value?: string; enabled: boolean; eligibility: EligibilityRule; createdAt: string }
interface WinnerSnapshot { employeeId?: string; fullName: string; department?: string; email?: string }
interface WinnerRecord { id: ID; prizeId: ID; prizeName: string; participantId: ID; snapshot: WinnerSnapshot; batchId: ID; sequence: number; drawnAt: string }
interface AuditEntry { id: ID; at: string; action: AuditAction; detail: string }
// AuditAction: 'draw'|'undo'|'reset-prize'|'reset-all'|'new-event'|'import-participants'|'import-backup'|'participant-delete'|'prize-delete'|...
interface EventInfo { name: string; subtitle: string; logoImageId?: ID; welcomeMessage: string; showWelcome: boolean }
interface Prefs { lang: 'en'|'vi'; soundOn: boolean; volume: number /*0..1*/; revealSpeed: 'normal'|'fast' }
interface EventState { schemaVersion: number; event: EventInfo; participants: Participant[]; prizes: Prize[]; winners: WinnerRecord[]; audit: AuditEntry[]; prefs: Prefs; currentPrizeId?: ID; nextSequence: number }
```
Derived (never stored): prize remaining = quantity − winners for prize; status = `not-started | in-progress | complete | disabled`.
Deleting a participant who has wins keeps their winner records (snapshot). Deleting a prize with winners requires confirm and removes its winner records (audited). Reducing quantity below winners already drawn is rejected.

## 5. Eligibility (pure, `services/draw/eligibility.ts`)
`getEligible(state, prizeId): Participant[]`, evaluated before every draw and again inside commit.
- Prize must exist, be enabled and have remaining > 0 (else no draw).
- A participant never wins the **same** prize twice (always).
- `allow-previous`: anyone not already a winner of this prize.
- `exclude-previous`: anyone with **no** winner record at all (any prize).
- Multiple wins under allow rules produce separate records. Participants are never removed from the master list on win. Eligibility is derived from `winners`, so undo/reset restore it automatically.

## 6. Draw engine (`services/draw`)
- `Rng { randomInt(maxExclusive: number): number }`. `cryptoRng` uses `crypto.getRandomValues(new Uint32Array(1))` with rejection sampling: `limit = 2**32 - (2**32 % n)`, redraw while `x >= limit`, return `x % n`. Throws on n < 1 or n > 2**32. Tests inject a deterministic RNG. `Math.random` is never used for selection.
- `pickDistinct(ids, k, rng)`: partial Fisher–Yates on a copy → k distinct ids.
- `planDraw(state, prizeId, count, rng) → Result<DrawPlan, DrawError>`; `DrawPlan { batchId, prizeId, participantIds }`; errors `PRIZE_NOT_FOUND | PRIZE_DISABLED | PRIZE_COMPLETE | INVALID_COUNT | EXCEEDS_REMAINING | NO_ELIGIBLE | INSUFFICIENT_ELIGIBLE {available}`.
- `commitDraw(state, plan, now) → Result<EventState, DrawError>`: re-validates (eligibility, remaining, distinct), appends `WinnerRecord`s with `sequence = nextSequence++`, audit entry; if `batchId` already present in winners → returns state unchanged (idempotent).
- `mergeBatch(edited, recorded, batchId) → EventState | undefined`: puts an already recorded batch on top of edits made in the same window while it was being saved; undefined when they leave no room for it.
- `undoLastBatch`, `resetPrize`, `resetAllResults`, `newEvent({keepParticipants})` — pure, audited.

## 7. Store & persistence
- Zustand store holds `EventState` + UI flags (`hydrated`, `drawInFlight`). Every mutating action goes through services, then persists.
- IndexedDB db `luckydraw` v1: store `kv` (key `state` → EventState JSON, key `revision` → save counter, missing = 0) and `images` (id → bytes + mime + createdAt). Write-through: draw commits are **awaited** before reveal; other writes debounced ≤150 ms and flushed on `pagehide`/`visibilitychange`.
- Draw flow: lock (`drawInFlight`) → check the stored revision → planDraw → commitDraw → await persist → put the result in `data` → unlock → UI reveals. Animation only reveals the stored result; refresh after commit shows winners as confirmed.
- **Several windows of one browser** share the database:
  - Compare-and-swap: a save names the revision its window last loaded or saved. One readwrite transaction compares it with the stored one; if they differ nothing is written and `StorageError` kind `conflict` is thrown, otherwise state + `revision + 1` are written. Backup import and reset/"Start fresh" overwrite whatever is stored but also advance the revision (it never goes back), so stale windows conflict.
  - Conflict: the stored state is adopted, the unsaved local change is dropped (never merged or forced), `conflictCount` goes up and `ConflictNotice` (App) shows a toast. Actions that wait for their save (`newEvent`, `removePrize`, image changes) return `STATE_CHANGED`.
  - Live sync: after each write the new revision is posted on a `BroadcastChannel` (`storage/sync.ts`); the other windows reload the state and adopt it. The revision is also checked on `focus` and when the page becomes visible (missed message, no BroadcastChannel). Adopting never writes or posts, and never touches `drawInFlight`. A remote change also drops an unsaved local one, with the same toast.
  - Draw: refused with `STATE_CHANGED` if the stored data changed since the operator pressed Draw or before the result was saved; nothing is recorded or animated. Other save failures keep the result in memory and return `persistError`.
  - Images are deleted in a transaction that checks the revision, so a stale window deletes nothing. The orphan cleanup of a new event spares images younger than 1 hour (possibly an upload another window has not saved yet).
  - Stage: a batch from another window appears directly in its confirmed/summary state. A running reveal keeps its own prize and records until it ends. When no prize is current, the stage saves its pick only for local data (`adoptedData` marks adopted data).
- `migrations.ts`: `CURRENT_SCHEMA_VERSION = 1`, `migrate(raw: unknown): EventState` validates shape and upgrades.
- Backup: JSON `{format:'luckydraw-backup', schemaVersion, exportedAt, state, images:{id:{mime, base64}}}`; import validates + migrates, replaces state after confirm.
- Persistence disclaimer (Settings + README): browser storage is per-browser/per-device, can be cleared, not a centralized or secure multi-user database; export backups.

## 8. Excel
- Import: `.xlsx`, `.xls`, `.csv`. `readWorkbook(ArrayBuffer) → {sheets: {name, rows: unknown[][]}[]}`. Header row = first non-empty row. `autoMap(headers)` via synonyms (EN+VI, case/diacritic-insensitive): employeeId [employee id, emp id, id, code, staff id, mã nv, mã nhân viên, msnv], fullName [full name, name, họ tên, họ và tên, tên], department [department, dept, phòng ban, bộ phận], email [email, e-mail, mail]. Unmapped columns go to `extra`.
- `validateRows(rows, mapping, existing) → {valid: Participant[], issues: {row, kind, message}[], stats: {total, valid, duplicatesInFile, duplicatesExisting, invalid, emptySkipped}}`. Full name required; employeeId recommended (warning only); numbers/dates coerced to trimmed strings; email format checked (warning, kept). Duplicates by normalized employeeId; rows without employeeId dedupe on normalized name+department (warning, not dropped — two people can share a name).
- Template: sheet `Participants` with headers `Employee ID, Full Name, Department, Email` + 3 example rows.
- Exports (file names `<event-slug>_<kind>_<yyyymmdd-hhmm>.xlsx`): participants; winners (`Sequence, Employee ID, Full Name, Department, Email, Prize Name, Draw Date, Draw Time`); winners by prize (one sheet per prize in display order, sanitized names ≤31 chars, unique); full results (`Summary`, `Prizes`, `Winners`, `Participants`). Dates local `yyyy-mm-dd`, time `HH:mm:ss`.
- Sample data: 60 Vietnamese-named participants across IT, HR, QA, Finance, Sales, Marketing; sample prizes: Grand 1 (allow), First 2 (exclude), Second 5 (exclude), Third 10 (allow), Consolation 20 (allow).

## 9. Design system
Palette tokens (Tailwind v4 `@theme`): `--color-ink: #080808`, `--color-panel: #121212`, `--color-panel-2: #1a1a1a`, `--color-gold: #D4AF37`, `--color-champagne: #F5D98E`, `--color-gold-dark: #8C6B20`, `--color-fg: #FFFFFF`, `--color-muted: #A1A1AA`, hairline `--color-line: rgb(212 175 55 / 0.18)`, `--color-danger: #E5484D`, `--color-success: #4CC38A`.
Fonts: display `Cormorant Garamond` (500/600, titles, prize names, winner names); UI `Be Vietnam Pro` (400/500). Uppercase + `tracking-[0.3em]` only for small eyebrow labels.
Metallic gold text: `bg-gradient-to-b from-champagne via-gold to-gold-dark bg-clip-text text-transparent` — used sparingly (titles, winner name). Corners: `rounded-sm` (2–4px) on cards/buttons; no large radii. Borders: 1px `line`; hover → `gold/40`. Shadows: only soft gold glow `0 0 40px rgb(212 175 55 / 0.12)` on featured elements. Buttons: primary = gold border + gold text, hover fills `gold/10`; solid gold variant only for the stage Draw button and confirm actions. Focus ring: 1px champagne outline offset 2px.
Admin layout: fixed left nav 240px (`panel`, right hairline), logo + event name on top, nav items with lucide icons, active = gold text + 2px gold left bar; content area max-w 1400px, page header (eyebrow + serif H1 + actions right). Tables: hairline row dividers, no zebra, sticky header.
Stage (`#/stage` chrome-less, also embedded in LuckyDrawPage with operator panel): see PLAN task 8.
Motion: 200–300 ms ease-out for UI; `prefers-reduced-motion` disables particles/confetti and shortens reveal.

## 10. Keyboard shortcuts
Space = draw (stage only), F = fullscreen toggle, Esc = exit fullscreen (browser default) / close overlays, M = toggle sound. Ignored when target is input/textarea/select/contenteditable or a dialog is open.

## 11. i18n
`I18nProvider` + `useT(ns)` returning `t(key, vars?)`. Dictionaries in `src/i18n/en/<ns>.ts` and `src/i18n/vi/<ns>.ts`, typed so VI must have every EN key. Namespaces: common, nav, dashboard, participants, prizes, draw, winners, settings. An optional `<key>_one` entry (English only) is used when the `count` variable is 1. Language stored in `prefs.lang`. Participant data is never translated.

## 12. MVP definition of done
The 15 acceptance criteria in the original request; `npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build` green; no console errors in a manual run.
