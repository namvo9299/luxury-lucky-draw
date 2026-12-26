# Graph Report - LuckyDraw  (2026-12-26)

## Corpus Check
- 232 files · ~103,903 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 24 file(s) not represented in the graph (top: (none) 22, .csv 1, .css 1)

## Summary
- 1509 nodes · 5061 edges · 68 communities (64 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 118 edges (avg confidence: 0.89)
- Token cost: 155,419 input · 0 output

## Graph Freshness
- Built from commit: `4f8551d0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- common/index.ts
- SPEC.md (Luxury Lucky Draw specification)
- Layout and Translation
- WinnersPage.test.tsx
- backup.ts
- src_i18n_index_uset
- IndexedDB Storage and Sync
- Draw Commands and Engine
- End-to-End Tests
- README.md (Luxury Lucky Draw)
- WinnersPage.tsx
- Store and Storage Interfaces
- Runtime Dependencies
- exports.ts
- draw/rng.ts
- ImportWizard.tsx
- useEventStore
- Sound Engine
- Dev Dependencies
- Spreadsheet Parsing
- types/index.ts
- lucide-react
- eventStore.ts
- State Migrations
- App TypeScript Config
- Draw Animation Sequence
- Stage.tsx
- BatchSummary.tsx
- WheelController
- Node TypeScript Config
- validate.test.ts
- Hub.tsx
- Sample Data and Template
- Excel Column Mapping
- ParticipantsPage.tsx
- Import Row Validation
- Store Persistence Internals
- ESLint Config
- Test Setup
- NPM Scripts
- Keyboard Shortcuts
- Vite Config
- Sample File Generator
- Button
- HalfWheel.tsx
- filemap.md (file index)
- Root TypeScript Config
- PLAN.md (task list and status)
- Favicon
- OperatorPanel.tsx
- IndexedDB write-through persistence
- Excel import and column auto-mapping
- Persist before reveal draw flow
- vercel.json
- Badge
- engines
- cn
- WinnersActions.tsx
- PresentationSettingsCard.tsx
- Stage.test.tsx
- FirstRunPanel.tsx
- Confetti.tsx
- measure.ts
- Toaster.tsx
- .paint
- HalfWheel.test.tsx
- useFullscreen.ts
- useStageScale.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 96 edges
2. `useEventStore` - 74 edges
3. `react` - 68 edges
4. `filemap.md (file index)` - 53 edges
5. `Button` - 52 edges
6. `SPEC.md (Luxury Lucky Draw specification)` - 48 edges
7. `Stage()` - 42 edges
8. `createEventStore()` - 42 edges
9. `lucide-react` - 41 edges
10. `ID` - 36 edges

## Surprising Connections (you probably didn't know these)
- `Conflict adoption (STATE_CHANGED)` --conceptually_related_to--> `conflictError()`  [INFERRED]
  docs/SPEC.md → src/services/storage/db.ts
- `Revision-safe image cleanup` --conceptually_related_to--> `deleteUnusedImages()`  [INFERRED]
  docs/SPEC.md → src/store/eventStore.ts
- `All-or-nothing draws across windows` --conceptually_related_to--> `drawExclusively()`  [INFERRED]
  docs/SPEC.md → src/store/eventStore.ts
- `Revision compare-and-swap saves` --conceptually_related_to--> `createIdbStorage()`  [INFERRED]
  docs/SPEC.md → src/services/storage/db.ts
- `Excel formats and recognized headers` --conceptually_related_to--> `HEADER_SYNONYMS`  [INFERRED]
  README.md → src/constants/headerSynonyms.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fair draw pipeline** — docs_spec_prize_eligibility_rules, docs_spec_unbiased_random_source_rejection_sampling, docs_spec_partial_fisher_yates_distinct_pick, docs_spec_plan_then_commit_draw, docs_spec_idempotent_batch_commit, docs_spec_persist_before_reveal_draw_flow [EXTRACTED 1.00]
- **Multi-window safety mechanism** — docs_spec_revision_compare_and_swap_saves, docs_spec_conflict_adoption_state_changed, docs_spec_broadcastchannel_live_sync_between_windows, docs_spec_all_or_nothing_draws_across_windows, docs_spec_revision_safe_image_cleanup [EXTRACTED 1.00]
- **Excel data lifecycle** — docs_spec_participant_import_template, docs_spec_excel_import_and_column_auto_mapping, docs_spec_import_row_validation_and_deduplication, docs_spec_excel_result_exports, docs_spec_sample_participants_and_prizes [INFERRED 0.85]

## Communities (68 total, 4 thin omitted)

### Community 0 - "common/index.ts"
Cohesion: 0.11
Nodes (29): react, BadgeProps, BadgeVariant, variants, ButtonProps, ButtonSize, ButtonVariant, iconSize (+21 more)

### Community 1 - "SPEC.md (Luxury Lucky Draw specification)"
Cohesion: 0.29
Nodes (8): Task 11: Multi-window safety, SPEC.md (Luxury Lucky Draw specification), BroadcastChannel live sync between windows, Goals and non-goals, MVP definition of done, Technology stack, Known limitations, Multi-window consistency

### Community 2 - "Layout and Translation"
Cohesion: 0.10
Nodes (26): Translated UI strings rule, Typed EN/VI i18n, downloadJson(), serialize(), StorageRecoveryDialog(), StorageRecoveryDialogProps, LangContext, Probe() (+18 more)

### Community 3 - "WinnersPage.test.tsx"
Cohesion: 0.07
Nodes (43): @testing-library/react, @testing-library/user-event, DEMO_EVENT_NAME, go(), bodyRows(), names(), PEOPLE, person() (+35 more)

### Community 4 - "backup.ts"
Cohesion: 0.11
Nodes (15): createEmptyState(), CURRENT_SCHEMA_VERSION, BACKUP_FORMAT, BackupFile, base64ToBytes(), bytesToBase64(), exportBackup(), isRecord() (+7 more)

### Community 5 - "src_i18n_index_uset"
Cohesion: 0.20
Nodes (21): Card, CardContent, CardHeader, CardTitle, PrizeProgressList(), STATUS_VARIANT, QuickActions(), ReadinessChecklist() (+13 more)

### Community 6 - "IndexedDB Storage and Sync"
Cohesion: 0.06
Nodes (34): commit(), createIdbStorage(), db(), run(), DB_VERSION, DEFAULT_DB_NAME, LuckyDrawDb, LuckyDrawSchema (+26 more)

### Community 7 - "Draw Commands and Engine"
Cohesion: 0.15
Nodes (36): Undo, reset and new event commands, DEFAULT_EVENT_INFO, MAX_SPIN_SECONDS, MIN_SPIN_SECONDS, appendAudit(), addParticipants(), AddParticipantsResult, addPrize() (+28 more)

### Community 8 - "End-to-End Tests"
Cohesion: 0.11
Nodes (28): DEMO_PRIZES, WINNER_COLUMNS, addParticipant(), addPrize(), BENIGN_CONSOLE_ERRORS, collectErrors(), drawAndSkip(), drawButton() (+20 more)

### Community 9 - "README.md (Luxury Lucky Draw)"
Cohesion: 0.44
Nodes (7): Prize eligibility rules, Sample participants and prizes, README.md (Luxury Lucky Draw), Demo event, Prize setup, Undo and reset results, getEligible

### Community 10 - "WinnersPage.tsx"
Cohesion: 0.33
Nodes (8): ALL, countBatches(), DEFAULT_WINNER_FILTER, filterWinners(), WinnerFilter, WinnerSort, View, normalizeText()

### Community 11 - "Store and Storage Interfaces"
Cohesion: 0.08
Nodes (7): DrawAvailabilityInput, PrizeInput, EventStoreActions, CommandError, ID, PrizeProgress, Result

### Community 12 - "Runtime Dependencies"
Cohesion: 0.09
Nodes (31): dependencies, clsx@^2.1.1, @fontsource/be-vietnam-pro@^5.3.1, @fontsource/saira@^6.0.0, idb@^8.0.4, lucide-react@^1.90.0, @radix-ui/react-dialog@^1.3.4, @radix-ui/react-dropdown-menu@^2.2.4 (+23 more)

### Community 13 - "exports.ts"
Cohesion: 0.14
Nodes (30): exportResults(), book(), buildFullResultsWorkbook(), buildParticipantsWorkbook(), buildWinnersByPrizeWorkbook(), buildWinnersWorkbook(), Cell, exportFileName() (+22 more)

### Community 14 - "draw/rng.ts"
Cohesion: 0.27
Nodes (8): createRngFromSource(), createSeededRng(), cryptoRng, mulberry32(), Rng, Uint32Source, createScriptedRng(), createScriptedSource()

### Community 15 - "ImportWizard.tsx"
Cohesion: 0.08
Nodes (17): errorMessage(), FIELD_LABEL, ImportWizard(), ImportWizardProps, IssueFilter, IssueList(), issueMessage(), isUsableSheet() (+9 more)

### Community 16 - "useEventStore"
Cohesion: 0.13
Nodes (32): ConfirmBody(), ConfirmDialogProps, DialogActions(), FieldError, Input, Label, Textarea, Switch (+24 more)

### Community 17 - "Sound Engine"
Cohesion: 0.07
Nodes (28): MusicField(), useFileAction(), loadTrack(), useSpinMusic(), getSoundEngine(), BARS, canDecodeMusic(), compose() (+20 more)

### Community 18 - "Dev Dependencies"
Cohesion: 0.08
Nodes (24): devDependencies, eslint@^9.39.5, jsdom@^29.1.1, @playwright/test@^1.66.0, tailwindcss@^4.3.5, @testing-library/dom@^10.4.2, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.15 (+16 more)

### Community 19 - "Spreadsheet Parsing"
Cohesion: 0.16
Nodes (21): cellToString(), CFB_SIG, checkFileSize(), dateToString(), fileExtension(), ImportError, ImportErrorCode, isEmptyRow() (+13 more)

### Community 20 - "types/index.ts"
Cohesion: 0.09
Nodes (47): Task 2: Domain core, Event data model, Merge recorded batch over concurrent edits, Partial Fisher-Yates distinct pick, Plan then commit draw, Schema versioning and migration, AUDIT_MAX_ENTRIES, DEFAULT_PREFS (+39 more)

### Community 21 - "lucide-react"
Cohesion: 0.11
Nodes (27): lucide-react, AppLayout(), AppLayoutProps, LanguageSwitch(), LanguageSwitchProps, BAR_ITEMS, cellClass(), CellContent() (+19 more)

### Community 22 - "eventStore.ts"
Cohesion: 0.06
Nodes (15): ACCEPTED_IMAGE_TYPES, BACKGROUND_MAX_DIM, ImageValidationError, MAX_BACKGROUND_BYTES, MAX_IMAGE_BYTES, RESIZABLE, ActionResult, apply() (+7 more)

### Community 23 - "State Migrations"
Cohesion: 0.24
Nodes (23): clampSpinSeconds(), arrayField(), assertUnique(), AUDIT_ACTIONS, ELIGIBILITY, fail(), isRecord(), migrate() (+15 more)

### Community 24 - "App TypeScript Config"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, jsx, lib, module, moduleDetection, moduleResolution, noEmit (+13 more)

### Community 25 - "Draw Animation Sequence"
Cohesion: 0.18
Nodes (20): BatchSummaryProps, DrawPhase, DrawSequenceAction, drawSequenceReducer(), DrawSequenceState, DrawTiming, endPhaseFor(), getDrawTiming() (+12 more)

### Community 26 - "Stage.tsx"
Cohesion: 0.14
Nodes (20): DrawBlock, drawBlockMessage(), drawBlockOf(), drawErrorMessage(), HalfWheelMode, sampleFillerNames(), activateFocusedControl(), endView() (+12 more)

### Community 27 - "BatchSummary.tsx"
Cohesion: 0.32
Nodes (7): motion@^15.0.2, motion, BatchSummary(), Layout, layoutFor(), TILES, useMoreBelow()

### Community 28 - "WheelController"
Cohesion: 0.21
Nodes (4): HalfWheel(), measureFor(), WheelController, WheelLayout

### Community 29 - "Node TypeScript Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, lib, module, moduleDetection, moduleResolution, noEmit, noUnusedLocals (+9 more)

### Community 30 - "validate.test.ts"
Cohesion: 0.18
Nodes (16): xlsx@https://cdn.sheetjs.com/xlsx-0.20.3/x..., xlsx, xlsxFile(), MAX_IMPORT_BYTES, SheetData, firstSheet(), ImportReport, HEAD (+8 more)

### Community 31 - "Hub.tsx"
Cohesion: 0.19
Nodes (20): HeadlineLines(), HubBox(), HubBoxProps, IdleHub(), IdleHubProps, Area, clamp(), fitHeadline() (+12 more)

### Community 32 - "Sample Data and Template"
Cohesion: 0.21
Nodes (13): asciiSlug(), at(), buildSampleWorkbook(), FAMILY_NAMES, generateSampleParticipants(), GIVEN_NAMES, MIDDLE_NAMES, SAMPLE_DEPARTMENTS (+5 more)

### Community 33 - "Excel Column Mapping"
Cohesion: 0.30
Nodes (9): FIELD_KEYS, FieldKey, HEADER_SYNONYMS, autoMap(), Candidate, containsTokens(), emptyMapping(), sameTokens() (+1 more)

### Community 34 - "ParticipantsPage.tsx"
Cohesion: 0.10
Nodes (25): ParticipantDetailsDialogProps, ParticipantFormDialogProps, buildSearchIndex(), collator, filterParticipants(), groupWinsByParticipant(), IndexedParticipant, nextSort() (+17 more)

### Community 35 - "Import Row Validation"
Cohesion: 0.19
Nodes (15): FormBody(), ParticipantFormDialog(), ColumnMapping, cellAt(), ImportIssue, ImportIssueCode, ImportIssueField, ImportStats (+7 more)

### Community 36 - "Store Persistence Internals"
Cohesion: 0.16
Nodes (26): conflictError(), errorName(), StorageError, toStorageError(), downscaleImage(), validateImageFile(), createEventStore(), adoptStored() (+18 more)

### Community 37 - "ESLint Config"
Cohesion: 0.18
Nodes (10): @eslint/js@^9.39.5, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.8, globals@^17.15.0, typescript-eslint@^8.75.0, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+2 more)

### Community 38 - "Test Setup"
Cohesion: 0.18
Nodes (6): fake-indexeddb@^6.2.9, @testing-library/jest-dom@^8.0.0, fake-indexeddb, @testing-library/jest-dom, elementProto, g

### Community 39 - "NPM Scripts"
Cohesion: 0.20
Nodes (10): scripts, build, dev, lint, preview, samples, test, test:e2e (+2 more)

### Community 40 - "Keyboard Shortcuts"
Cohesion: 0.33
Nodes (8): HotkeyHandler, HotkeyMap, isDialogOpen(), isEditableTarget(), normalizeKey(), Harness(), Probe(), useHotkeys()

### Community 41 - "Vite Config"
Cohesion: 0.25
Nodes (6): @tailwindcss/vite@^4.3.5, vite@^8.4.2, @vitejs/plugin-react@^6.3.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 42 - "Sample File Generator"
Cohesion: 0.22
Nodes (5): csv, outDir, root, sample, buildTemplateWorkbook()

### Community 43 - "Button"
Cohesion: 0.14
Nodes (22): App(), ConflictNotice(), LoadingScreen(), PAGES, Button, EmptyState(), Select(), Toaster() (+14 more)

### Community 44 - "HalfWheel.tsx"
Cohesion: 0.11
Nodes (35): SLOT_KEYS, SlotElements, TONES, rouletteSteps(), clamp(), easeInOutQuad(), easeOutCubic(), fitHubName() (+27 more)

### Community 45 - "filemap.md (file index)"
Cohesion: 0.24
Nodes (6): CLAUDE.md (project rules), Keep filemap current rule, Theme token only styling rule, filemap.md (file index), index.html (Vite HTML entry), root

### Community 47 - "PLAN.md (task list and status)"
Cohesion: 0.38
Nodes (10): PLAN.md (task list and status), Task 10: E2E and README, Task 1: Scaffold, Task 3: Design system, shell, i18n, Task 6: Participants page and import, Task 7: Prizes page, Task 8: Lucky draw stage, Task 9: Winners, dashboard, settings (+2 more)

### Community 49 - "OperatorPanel.tsx"
Cohesion: 0.21
Nodes (14): BatchSizeControl(), BatchSizeControlProps, blurIfMouse(), clampBatchSize(), DrawUiState, useDrawUiStore, LastBatchCard(), PresentationSettings() (+6 more)

### Community 50 - "IndexedDB write-through persistence"
Cohesion: 0.36
Nodes (5): Task 4: Store and persistence, IndexedDB write-through persistence, JSON backup format, Zustand event store, Backup and restore

### Community 51 - "Excel import and column auto-mapping"
Cohesion: 0.39
Nodes (8): Task 5: Excel services, Excel import and column auto-mapping, Excel result exports, Import row validation and deduplication, Participant import template, Excel formats and recognized headers, Import participants walkthrough, Result exports

### Community 52 - "Persist before reveal draw flow"
Cohesion: 0.38
Nodes (4): Keyboard shortcuts, Presentation stage, Presentation mode, Running the draw

### Community 53 - "vercel.json"
Cohesion: 0.29
Nodes (6): Vercel static deployment, buildCommand, framework, headers, outputDirectory, $schema

### Community 54 - "Badge"
Cohesion: 0.20
Nodes (17): Badge, ParticipantDetailsDialog(), Row(), AuditLog(), DESTRUCTIVE, shortBatchId(), WinnerCards(), DetailsBody() (+9 more)

### Community 56 - "cn"
Cohesion: 0.42
Nodes (13): Table, TableProps, TBody, TD, TH, THead, TR, MapStep() (+5 more)

### Community 57 - "WinnersActions.tsx"
Cohesion: 0.20
Nodes (17): Page(), DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuItemProps, DropdownMenuSeparator, DropdownMenuTrigger, RecordCard (+9 more)

### Community 59 - "Stage.test.tsx"
Cohesion: 0.27
Nodes (7): drawButton(), otherWindow(), reducedMotion, seed(), stage(), startDraw(), store()

### Community 60 - "FirstRunPanel.tsx"
Cohesion: 0.27
Nodes (9): ConfirmDialog(), FirstRunPanel(), COLORS, HeroPanel(), point(), Wheel(), WHITE_SEGMENTS, hasEventData() (+1 more)

### Community 61 - "Confetti.tsx"
Cohesion: 0.32
Nodes (6): COLOR_TOKENS, Confetti(), ConfettiProps, Piece, rand(), readColors()

### Community 62 - "measure.ts"
Cohesion: 0.48
Nodes (6): BoxSize, createMeasure(), displayMeasure(), onFontsLoaded(), useDisplayMeasure(), useFontLoads()

### Community 63 - "Toaster.tsx"
Cohesion: 0.26
Nodes (9): barColor, toast, TOAST_DURATION_MS, ToastItem, ToastOptions, ToastState, ToastTone, trim() (+1 more)

### Community 64 - ".paint"
Cohesion: 0.29
Nodes (4): mod(), SlotNames, slotWindow(), spin()

### Community 65 - "HalfWheel.test.tsx"
Cohesion: 0.29
Nodes (5): HalfWheelProps, NAMES, queue, setup(), SLOT_POOL_SIZE

### Community 66 - "useFullscreen.ts"
Cohesion: 0.53
Nodes (5): FullscreenControls, getSnapshot(), isSupported(), subscribe(), useFullscreen()

### Community 67 - "useStageScale.ts"
Cohesion: 0.70
Nodes (3): stageScale(), subscribe(), useStageScale()

## Knowledge Gaps
- **3 isolated node(s):** `Goals and non-goals`, `MVP definition of done`, `Favicon: Gold Star on Black Tile`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 360 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `filemap.md (file index)` connect `filemap.md (file index)` to `common/index.ts`, `SPEC.md (Luxury Lucky Draw specification)`, `Layout and Translation`, `WinnersPage.test.tsx`, `backup.ts`, `src_i18n_index_uset`, `IndexedDB Storage and Sync`, `Draw Commands and Engine`, `End-to-End Tests`, `README.md (Luxury Lucky Draw)`, `WinnersPage.tsx`, `Runtime Dependencies`, `exports.ts`, `draw/rng.ts`, `ImportWizard.tsx`, `useEventStore`, `Sound Engine`, `Spreadsheet Parsing`, `types/index.ts`, `lucide-react`, `eventStore.ts`, `State Migrations`, `Draw Animation Sequence`, `Stage.tsx`, `Sample Data and Template`, `Excel Column Mapping`, `ParticipantsPage.tsx`, `Import Row Validation`, `ESLint Config`, `Keyboard Shortcuts`, `Vite Config`, `Button`, `PLAN.md (task list and status)`, `OperatorPanel.tsx`, `vercel.json`, `WinnersActions.tsx`, `useStageScale.ts`?**
  _High betweenness centrality (0.221) - this node is a cross-community bridge._
- **What connects `Goals and non-goals`, `MVP definition of done`, `Favicon: Gold Star on Black Tile` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `common/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11498257839721254 - nodes in this community are weakly interconnected._
- **Why does `react` connect `common/index.ts` to `Layout and Translation`, `WinnersPage.test.tsx`, `src_i18n_index_uset`, `WinnersPage.tsx`, `Runtime Dependencies`, `ImportWizard.tsx`, `useEventStore`, `Sound Engine`, `lucide-react`, `Draw Animation Sequence`, `Stage.tsx`, `BatchSummary.tsx`, `Hub.tsx`, `ParticipantsPage.tsx`, `Import Row Validation`, `Keyboard Shortcuts`, `Button`, `HalfWheel.tsx`, `filemap.md (file index)`, `OperatorPanel.tsx`, `Badge`, `cn`, `WinnersActions.tsx`, `PresentationSettingsCard.tsx`, `FirstRunPanel.tsx`, `Confetti.tsx`, `measure.ts`, `HalfWheel.test.tsx`, `useFullscreen.ts`, `useStageScale.ts`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `Layout and Translation` be split into smaller, more focused modules?**
  _Cohesion score 0.09502262443438914 - nodes in this community are weakly interconnected._
- **Should `WinnersPage.test.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06502816180235535 - nodes in this community are weakly interconnected._
- **Should `backup.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10574712643678161 - nodes in this community are weakly interconnected._