# Luxury Lucky Draw

A local-only lucky draw web app for corporate events: import the guest list from Excel, set up prizes with per-prize eligibility rules, run a cryptographically fair draw on a presentation screen with a spinning name wheel, and export the results. There is no backend, no account and no network call. Everything runs and is stored in the browser.

## Features

- **Participant import** from `.xlsx`, `.xls` or `.csv`, with automatic column mapping (English and Vietnamese headers), a manual mapping step, a validation review (duplicates, missing names, invalid emails) and a downloadable template.
- **Participant management**: diacritic-insensitive search, department filter, sorting, pagination, add / edit / delete, details with win history.
- **Prizes**: name, description, value, image, quantity, enabled switch, drag-and-drop order, and an eligibility rule per prize (allow or exclude previous winners).
- **Fair draw engine**: `crypto.getRandomValues` with rejection sampling (no modulo bias), distinct winners per batch, and results that are saved before any animation runs.
- **Stage / presentation mode**: half wheel of names, winner reveal, batch summary, confetti, synthesized sound effects, music while the wheel turns (built-in or your own file), your own background photo, fullscreen and keyboard shortcuts, optimized for 1920×1080.
- **Batch draws**: draw 1 to all remaining winners of a prize at once.
- **Refresh-safe**: reloading the page during or after a draw shows the confirmed result. It never draws again or replays the animation.
- **Winners history**: search and filters, list or grouped by prize, winner details, audit log, undo last draw, reset a prize, reset all.
- **Exports**: participants, winners, winners by prize, full event results (Excel), and full JSON backups including images.
- **Dashboard**: progress per prize, recent winners, readiness checklist, demo event with 60 sample participants and 5 prizes.
- **Works on phones** (from 360 px wide): bottom navigation, card lists, and a touch-friendly stage in portrait and landscape.
- **English and Vietnamese** user interface.

## Requirements

- Node.js 22
- A recent Chromium-based browser, Firefox or Safari

## Install

```bash
npm install
# only needed for the end-to-end tests:
npx playwright install chromium
```

## Run

```bash
npm run dev       # development server at http://localhost:5173
npm run build     # type-check and build into dist/
npm run preview   # serve the production build locally
```

`dist/` is a fully static site. Serve it from a local web server on the event laptop, or put it online as described below.

## Deploy

Live at **https://luxury-lucky-draw.vercel.app**, hosted on [Vercel](https://vercel.com) (`vercel.json`). To publish an update, run this from the project folder:

```bash
npx vercel login           # once
npx vercel deploy --prod   # first deploy and every update
```

Share the production address, `https://<project>.vercel.app`. Do not share the per-deployment URL that is also printed: it can ask visitors for a Vercel login.

To check the deployed site, run the end-to-end tests against it:

```bash
PLAYWRIGHT_BASE_URL=https://<project>.vercel.app npm run test:e2e
```

```powershell
$env:PLAYWRIGHT_BASE_URL = 'https://<project>.vercel.app'; npm run test:e2e; Remove-Item Env:PLAYWRIGHT_BASE_URL
```

Good to know:

- **Every visitor gets their own empty copy.** The link shares the app, not the data: participants and winners are not shared between people or devices.
- **Data entered on localhost does not carry over** to the public address. Move it with **Settings → Data → Export backup**, then **Import backup** on the public address.
- Vercel's free Hobby plan is meant for non-commercial use.

Any other static host works too: run `npm run build` and upload `dist/`. The app uses hash routing (`#/participants`, `#/stage`, ...) and a relative base path, so it also runs from a sub-folder and needs no server-side rewrites.

## Tests

```bash
npm test            # unit and component tests (Vitest + Testing Library + fake-indexeddb)
npm run test:e2e    # end-to-end tests (Playwright, Chromium, starts the dev server automatically)
npm run typecheck
npm run lint
```

`npm run samples` regenerates the files in `public/samples/`.

The end-to-end suite (`e2e/`) covers importing the sample workbook and drawing, eligibility rules and exhausted pools, persistence across reloads and undo, several windows at once, all Excel exports plus the backup, presentation shortcuts and language switching, and the main flows on a phone screen. Every test starts from an empty database and fails on any console error.

## Usage walkthrough

### 1. Import participants

1. Open **Participants → Import Excel** and drop a `.xlsx`, `.xls` or `.csv` file (up to 10 MB).
2. If the workbook has several sheets, choose the one that holds the list.
3. **Map columns**: Employee ID, Full name, Department and Email are filled in automatically from the header row (see [Excel formats](#excel-formats)). Change any mapping with the drop-downs; only Full name is required. Unmapped columns are kept as extra info on each participant.
4. **Review**: the totals show how many rows will be imported, duplicates in the file, people already in the list, invalid rows and warnings. Every issue is listed with its row number.
5. Confirm. Rows whose employee ID is already in the list are skipped, so you can import the same file again after adding people.

You can also add participants one at a time, or download the template from the Participants page.

### 2. Prizes

On **Prizes**, add each prize with a quantity (number of winners) and choose **who can win**:

- **Allow previous winners**: anyone who has not won *this* prize.
- **Exclude previous winners**: only people who have not won *any* prize yet.

Drag the rows (or use the arrows) to set the draw order. Disabled prizes cannot be drawn. A quantity cannot be lowered below the number of winners already drawn.

### 3. Running the draw

Open **Lucky Draw**. The stage on this page is exactly what the audience sees, and the operator panel next to it lets you:

- pick the current prize (it shows remaining slots and how many people are eligible right now),
- set **winners per draw** (1 up to all remaining winners), or use **Draw all remaining**,
- switch sound, music, volume, spin time (2–30 s) and reveal speed (normal / fast).

Press **Draw** (or Space). The winners are chosen and saved first. Then the wheel spins and the names are revealed one by one, ending with a summary for multi-winner batches. **Skip** (Enter) jumps straight to the result. If the draw is impossible, the stage explains why (prize complete, disabled, not enough eligible participants) and offers to draw the available number instead.

### 4. Presentation mode

**Open presentation** switches the same tab to the chrome-less `#/stage` view and requests fullscreen. Move the mouse to reveal the way back to the operator view; on touch devices the back button is always visible.

| Key | Action |
| --- | --- |
| Space | Draw (on the stage) |
| Enter | Skip the animation / continue |
| ← / → | Previous / next prize |
| F | Toggle fullscreen |
| M | Sound on / off |
| Esc | Exit fullscreen / close a dialog |

Shortcuts are ignored while typing in a field, while a dialog is open, or with Ctrl / Alt / Meta held.

### 5. Undo and reset

On **Winners → Admin**:

- **Undo last draw** removes the most recent batch. Those people become eligible again.
- **Reset a prize** removes all winners of one prize.
- **Reset all results** removes every winner record and restarts numbering at 1. You must type `RESET` to confirm.

Every action is recorded in the audit log at the bottom of the Winners page.

### 6. Exports

- **Winners → Export**: *All winners*, *Winners by prize* (one sheet per prize), *Full event results* (Summary, Prizes, Winners, Participants).
- **Participants → Export participants**.
- **Settings → Data**: participants and full results exports.

File names follow `<event-slug>_<kind>_<yyyymmdd-hhmm>.xlsx`, for example `year-end-gala-2026_winners_20261220-2130.xlsx`.

### 7. Backups

**Settings → Data → Export backup** downloads a JSON file (`format: "luckydraw-backup"`) with everything: participants, prizes, winners, audit log, settings and images (base64). **Import backup** validates the file, migrates it to the current schema and, after confirmation, replaces all data in this browser. Export a backup before the event and again after the last draw.

**Start new event** clears prizes, winners, event details and the audit log (optionally keeping the participant list). **Reset application** wipes everything.

## Random draw algorithm

Winner selection lives in `src/services/draw` and has no UI dependencies. `Math.random` is never used to pick winners. It only drives decorative filler names on the wheel.

1. **Random source**: `crypto.getRandomValues(new Uint32Array(1))` gives a uniform 32-bit integer `x` in `[0, 2^32)`.
2. **Rejection sampling**: to get a uniform integer in `[0, n)`:

   ```
   limit = 2^32 − (2^32 mod n)
   repeat x = random uint32 while x ≥ limit
   return x mod n
   ```

   A plain `x mod n` is biased whenever `n` does not divide `2^32`: the first `2^32 mod n` results would get one extra chance each. Discarding the incomplete last block (`x ≥ limit`) leaves exactly `limit / n` source values for every result, so every participant has exactly the same probability. A redraw happens with probability below `n / 2^32`, so it is almost never needed.
3. **k distinct winners**: a partial Fisher–Yates shuffle runs on a copy of the eligible list. For `i = 0 … k−1`, swap position `i` with a uniformly random position `j ∈ [i, len)`. The first `k` elements are a uniformly random, duplicate-free selection, and the cost is O(k) random numbers.
4. **Plan, then commit**: `planDraw` computes the eligible pool and picks the winners. `commitDraw` re-validates everything (the prize still exists, is enabled and has enough remaining slots, and every winner is still eligible and distinct), then appends the winner records with increasing sequence numbers and an audit entry.
5. **Saved before shown**: the store awaits the IndexedDB write of the committed result before the UI starts the reveal animation. The animation only *reveals* stored winners. It cannot influence or change the result, and a reload after the commit shows the confirmed winners without drawing again.
6. **Draw lock, idempotency and several windows**: a draw-in-flight lock rejects a second draw (double click, Space held) until the first one finishes. Each batch has a unique `batchId`, and committing a batch whose id is already recorded is a no-op, so the same batch can never be stored twice. Across windows of the same browser, the result is written only if the stored data is still the data it was drawn from. If another window saved first, nothing is recorded or animated, the latest data is loaded and the operator is asked to draw again. Two windows drawing at the same moment can therefore never exceed a prize's quantity or break an eligibility rule.

## Eligibility rules

Eligibility is a pure function of the current state (`getEligible(state, prizeId)` in `src/services/draw/eligibility.ts`). It is evaluated before every draw and again inside the commit.

- A prize must exist, be enabled and have remaining slots.
- **Never the same prize twice**: a participant can never win the *same* prize twice, whatever its rule. This was a deliberate decision: a prize with quantity 5 goes to 5 different people.
- **Allow previous winners**: everyone who has not won this prize, including winners of other prizes.
- **Exclude previous winners**: only people with no winner record at all, for any prize.
- **Dynamic evaluation**: nothing is removed from the participant list on a win. Eligibility is derived from the winner records each time, so undo and reset restore eligibility automatically, and the order in which prizes are drawn matters.
- **Multiple wins**: under "allow" rules a person can win several different prizes. Each win is a separate winner record with its own sequence number, and the participant details show all their wins.

**Example** (the demo event, drawn in display order):

| Step | Prize (rule, quantity) | Who is eligible |
| --- | --- | --- |
| 1 | Grand Prize (allow, 1) | all 60 people → *A* wins |
| 2 | First Prize (exclude, 2) | 59 people: everyone except *A* → *B*, *C* win |
| 3 | Second Prize (exclude, 5) | 57 people: not *A*, *B*, *C* → *D … H* win |
| 4 | Third Prize (allow, 10) | all 60 people, *A*–*H* included, since none of them has won Third Prize |
| 5 | Consolation Prize (allow, 20) | everyone who has not won Consolation Prize yet |

If step 4 is drawn before step 2, the First Prize pool shrinks further, because every Third Prize winner is then a previous winner. Undoing step 1 makes *A* eligible for First and Second Prize again.

## Data and privacy

- All data lives in this browser's **IndexedDB** (database `luckydraw`): one versioned state document plus uploaded images. Nothing leaves the device: no server, analytics, fonts CDN or external API.
- The state carries a `schemaVersion`. On load, `migrations.ts` validates the stored shape and upgrades older versions. If stored data cannot be read, the app does not overwrite it: it offers to download the raw data or start fresh.
- Writes are debounced (≤150 ms) and flushed when the page is hidden or closed. Draw results are written immediately and awaited before they are revealed. If saving fails, a persistent warning tells you to export a backup.
- **Several windows of the same browser stay in sync.** Every save checks that no other window saved in the meantime, so an outdated window can never overwrite newer results. If two windows change something at the same moment, the first one wins: the other loads the latest data and a message asks you to repeat your last change.
- **Browser storage is not a centralized database or a secure multi-user system.** Data is per browser and per device, can be cleared by the user, by browser settings or by storage pressure, and is readable by anyone who uses this browser profile. Use **Export backup** regularly and keep the file somewhere safe.

## Excel formats

**Import**: `.xlsx`, `.xls`, `.csv` (UTF-8, a BOM is fine), up to 10 MB. The first non-empty row is the header row. Headers are matched case-, accent- and whitespace-insensitively:

| Field | Recognized headers |
| --- | --- |
| Employee ID | employee id, employee code, emp id, emp no, staff id, staff code, id, code, mã nv, mã nhân viên, msnv, mã số nhân viên, mã |
| Full name (required) | full name, name, employee name, họ tên, họ và tên, tên, tên nhân viên |
| Department | department, dept, division, team, phòng ban, bộ phận, phòng, đơn vị |
| Email | email, e-mail, mail, email address, thư điện tử |

Rows are deduplicated by employee ID (trimmed, case-insensitive). Rows without an employee ID get a generated internal ID. Numbers and dates are imported as text.

**Template and samples** (also served by the app):

- `public/samples/participants_template.xlsx`: sheet `Participants` with `Employee ID, Full Name, Department, Email` and 3 example rows
- `public/samples/sample_participants.xlsx`: 60 sample participants across IT, HR, QA, Finance, Sales and Marketing
- `public/samples/sample_participants.csv`: the same 60 participants as UTF-8 CSV with BOM

**Export workbooks**:

| Export | Sheets |
| --- | --- |
| Participants | `Participants`: Employee ID, Full Name, Department, Email, plus extra-info columns |
| All winners | `Winners`: Sequence, Employee ID, Full Name, Department, Email, Prize Name, Draw Date, Draw Time |
| Winners by prize | one sheet per prize in display order (names sanitized to 31 characters, unique), same columns |
| Full event results | `Summary`, `Prizes`, `Winners`, `Participants` |

Dates are local `yyyy-mm-dd` and times local `HH:mm:ss`.

## Project structure

```
src/
  types/        domain types
  constants/    defaults, schema version, header synonyms
  services/
    draw/       rng, eligibility, draw engine, commands (undo/reset), audit
    storage/    IndexedDB, repository, migrations, backup, images
    excel/      parse, mapping, validation, template, sample data
    export/     Excel exports, downloads
    sound/      Web Audio sound engine, spin music
  store/        zustand store (persistence, draw lock) and selectors
  i18n/         provider, useT, en/ and vi/ dictionaries
  hooks/        hotkeys, fullscreen, image URLs, media queries
  components/   common design system, layout, and one folder per page area
  pages/        Dashboard, Participants, Prizes, Lucky Draw, Winners, Settings, Stage
  utils/        ids, dates, strings, cn
  tests/        shared test setup and fixtures
e2e/            Playwright end-to-end tests
scripts/        generate-samples.ts
public/samples/ template and sample participant files
docs/           SPEC.md, PLAN.md
```

See `filemap.md` for a file-by-file index.

## Known limitations

- **Single browser, single device.** Windows and tabs of the same browser profile stay in sync. Other browsers, private windows, devices and users do not.
- **The animation plays only in the window where the draw is started.** Other windows show the confirmed result as soon as it is saved, which is before the reveal ends in the first window. To show the animation on the projector, start the draw in the projector window (or use **Open presentation** in the same tab).
- **The current prize, language and sound settings are shared** by all windows, because they are part of the event data.
- **Frozen header rows** in exported Excel files are not supported (SheetJS Community Edition does not write them).
- **Images** (prize pictures, event logo) are limited to 5 MB each and stored locally in IndexedDB.
- **Audio** starts only after a user gesture (browser autoplay policy). The first click or key press on the stage unlocks it.
- **Fullscreen** also requires a user gesture: use the button or press F.
- **Screen sizes**: the app works from 360 px wide. The stage is optimized for 1920×1080.
- **Safari** may evict IndexedDB data of sites that have not been visited for a while (and in private windows data is discarded). Keep a backup.
