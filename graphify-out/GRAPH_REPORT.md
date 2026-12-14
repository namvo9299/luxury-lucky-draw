# Graph Report - LuckyDraw  (2026-12-14)

## Corpus Check
- 203 files · ~81,229 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 24 file(s) not represented in the graph (top: (none) 22, .csv 1, .css 1)

## Summary
- 1213 nodes · 4350 edges · 49 communities (46 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 100 edges (avg confidence: 0.9)
- Token cost: 155,419 input · 0 output

## Community Hubs (Navigation)
- App Shell and Dashboard
- Project Docs and Design
- Layout and Translation
- Page and Component Tests
- Event State and Backup
- Shared UI Components
- IndexedDB Storage and Sync
- Draw Commands and Engine
- End-to-End Tests
- Forms and Settings UI
- Tables and Import Wizard
- Store and Storage Interfaces
- Runtime Dependencies
- Excel Result Exports
- Random Draw and Audit
- Participant List and Search
- Prize Management
- Sound Engine
- Dev Dependencies
- Spreadsheet Parsing
- Prize Eligibility and Types
- Winners Page Actions
- Event Store and Images
- State Migrations
- App TypeScript Config
- Draw Animation Sequence
- Presentation Stage
- Winner Reveal and Batches
- Detail Dialogs and Dates
- Node TypeScript Config
- Workbook Writing and Download
- Event Store Tests
- Sample Data and Template
- Excel Column Mapping
- Toast Notifications
- Import Row Validation
- Store Persistence Internals
- ESLint Config
- Test Setup
- NPM Scripts
- Keyboard Shortcuts
- Vite Config
- Sample File Generator
- Confetti and Reduced Motion
- Roulette Animation
- Fullscreen Control
- Root TypeScript Config
- Node Engine Version
- Favicon

## God Nodes (most connected - your core abstractions)
1. `useT()` - 107 edges
2. `cn()` - 83 edges
3. `useEventStore` - 64 edges
4. `createEventStore()` - 59 edges
5. `react` - 54 edges
6. `filemap.md (file index)` - 53 edges
7. `Button` - 50 edges
8. `SPEC.md (Luxury Lucky Draw specification)` - 48 edges
9. `Stage()` - 46 edges
10. `Card` - 36 edges

## Surprising Connections (you probably didn't know these)
- `Excel formats and recognized headers` --conceptually_related_to--> `HEADER_SYNONYMS`  [INFERRED]
  README.md → src/constants/headerSynonyms.ts
- `Conflict adoption (STATE_CHANGED)` --conceptually_related_to--> `conflictError()`  [INFERRED]
  docs/SPEC.md → src/services/storage/db.ts
- `Revision compare-and-swap saves` --conceptually_related_to--> `createIdbStorage()`  [INFERRED]
  docs/SPEC.md → src/services/storage/db.ts
- `Unreadable data recovery` --conceptually_related_to--> `loadInitialState()`  [INFERRED]
  README.md → src/services/storage/repository.ts
- `Revision-safe image cleanup` --conceptually_related_to--> `deleteUnusedImages()`  [INFERRED]
  docs/SPEC.md → src/store/eventStore.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fair draw pipeline** — docs_spec_prize_eligibility_rules, docs_spec_unbiased_random_source_rejection_sampling, docs_spec_partial_fisher_yates_distinct_pick, docs_spec_plan_then_commit_draw, docs_spec_idempotent_batch_commit, docs_spec_persist_before_reveal_draw_flow [EXTRACTED 1.00]
- **Multi-window safety mechanism** — docs_spec_revision_compare_and_swap_saves, docs_spec_conflict_adoption_state_changed, docs_spec_broadcastchannel_live_sync_between_windows, docs_spec_all_or_nothing_draws_across_windows, docs_spec_revision_safe_image_cleanup [EXTRACTED 1.00]
- **Excel data lifecycle** — docs_spec_participant_import_template, docs_spec_excel_import_and_column_auto_mapping, docs_spec_import_row_validation_and_deduplication, docs_spec_excel_result_exports, docs_spec_sample_participants_and_prizes [INFERRED 0.85]

## Communities (49 total, 3 thin omitted)

### Community 0 - "App Shell and Dashboard"
Cohesion: 0.08
Nodes (67): App(), ConflictNotice(), LoadingScreen(), PAGES, Card, CardContent, CardHeader, CardProps (+59 more)

### Community 1 - "Project Docs and Design"
Cohesion: 0.06
Nodes (57): CLAUDE.md (project rules), Keep filemap current rule, Theme token only styling rule, Translated UI strings rule, PLAN.md (task list and status), Task 10: E2E and README, Task 11: Multi-window safety, Task 1: Scaffold (+49 more)

### Community 2 - "Layout and Translation"
Cohesion: 0.08
Nodes (27): AmbientGlow(), AppLayout(), AppLayoutProps, PageHeaderProps, NAV_ITEMS, NavItem, Sidebar(), SidebarProps (+19 more)

### Community 3 - "Page and Component Tests"
Cohesion: 0.07
Nodes (31): @testing-library/react, @testing-library/user-event, DEMO_EVENT_NAME, hasEventData(), loadDemoEvent(), downloadJson(), serialize(), StorageRecoveryDialog() (+23 more)

### Community 4 - "Event State and Backup"
Cohesion: 0.10
Nodes (35): Schema versioning and migration, createEmptyState(), CURRENT_SCHEMA_VERSION, DEFAULT_EVENT_INFO, DEFAULT_PREFS, AddParticipantsResult, twoPrizes(), range() (+27 more)

### Community 5 - "Shared UI Components"
Cohesion: 0.11
Nodes (31): react, BadgeProps, BadgeVariant, variants, ButtonProps, ButtonSize, ButtonVariant, iconSize (+23 more)

### Community 6 - "IndexedDB Storage and Sync"
Cohesion: 0.07
Nodes (31): commit(), conflictError(), createIdbStorage(), db(), run(), DB_VERSION, DEFAULT_DB_NAME, errorName() (+23 more)

### Community 7 - "Draw Commands and Engine"
Cohesion: 0.19
Nodes (35): Undo, reset and new event commands, appendAudit(), addParticipants(), addPrize(), cleanOptional(), CommandResult, definedOnly(), employeeKey() (+27 more)

### Community 8 - "End-to-End Tests"
Cohesion: 0.14
Nodes (23): DEMO_PRIZES, WINNER_COLUMNS, addParticipant(), addPrize(), BENIGN_CONSOLE_ERRORS, collectErrors(), drawAndSkip(), drawButton() (+15 more)

### Community 9 - "Forms and Settings UI"
Cohesion: 0.18
Nodes (28): Button, ConfirmBody(), ConfirmDialog(), Dialog(), FieldError, Input, Label, Textarea (+20 more)

### Community 10 - "Tables and Import Wizard"
Cohesion: 0.17
Nodes (30): Select(), Table, TBody, TD, TH, THead, TR, errorMessage() (+22 more)

### Community 11 - "Store and Storage Interfaces"
Cohesion: 0.08
Nodes (4): StorageAdapter, EventStoreActions, duringFirstSave(), ID

### Community 12 - "Runtime Dependencies"
Cohesion: 0.08
Nodes (32): dependencies, clsx@^2.1.1, @fontsource/be-vietnam-pro@^5.3.1, @fontsource/cormorant-garamond@^5.3.1, idb@^8.0.4, lucide-react@^1.90.0, @radix-ui/react-dialog@^1.3.4, @radix-ui/react-dropdown-menu@^2.2.4 (+24 more)

### Community 13 - "Excel Result Exports"
Cohesion: 0.14
Nodes (30): exportResults(), book(), buildFullResultsWorkbook(), buildParticipantsWorkbook(), buildWinnersByPrizeWorkbook(), buildWinnersWorkbook(), Cell, exportFileName() (+22 more)

### Community 14 - "Random Draw and Audit"
Cohesion: 0.14
Nodes (18): Merge recorded batch over concurrent edits, Partial Fisher-Yates distinct pick, Plan then commit draw, AUDIT_MAX_ENTRIES, mergeBatch(), snapshotOf(), drawOk(), createRngFromSource() (+10 more)

### Community 15 - "Participant List and Search"
Cohesion: 0.14
Nodes (23): ParticipantDetailsDialogProps, ParticipantFormDialogProps, buildSearchIndex(), collator, filterParticipants(), groupWinsByParticipant(), IndexedParticipant, nextSort() (+15 more)

### Community 16 - "Prize Management"
Cohesion: 0.16
Nodes (21): lucide-react, EmptyState(), commandErrorMessage(), imageErrorMessage(), ELIGIBILITY_OPTIONS, ImageChange, PrizeFormDialog(), PrizeFormDialogProps (+13 more)

### Community 17 - "Sound Engine"
Cohesion: 0.10
Nodes (10): getSoundEngine(), AudioContextCtor, audioContextCtor(), createSoundEngine(), live(), runScheduler(), scheduleTick(), tone() (+2 more)

### Community 18 - "Dev Dependencies"
Cohesion: 0.08
Nodes (24): devDependencies, eslint@^9.39.5, jsdom@^29.1.1, @playwright/test@^1.66.0, tailwindcss@^4.3.5, @testing-library/dom@^10.4.2, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.15 (+16 more)

### Community 19 - "Spreadsheet Parsing"
Cohesion: 0.14
Nodes (23): cellToString(), CFB_SIG, checkFileSize(), dateToString(), fileExtension(), ImportError, ImportErrorCode, isEmptyRow() (+15 more)

### Community 20 - "Prize Eligibility and Types"
Cohesion: 0.15
Nodes (20): Task 2: Domain core, Event data model, Prize eligibility rules, DrawAvailabilityInput, countDrawn(), explainIneligibility(), getEligible, getEligibleParticipants() (+12 more)

### Community 21 - "Winners Page Actions"
Cohesion: 0.20
Nodes (19): DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuItemProps, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, ALL (+11 more)

### Community 22 - "Event Store and Images"
Cohesion: 0.13
Nodes (17): ParticipantPatch, PrizeInput, PrizePatch, downscaleImage(), ImageValidationError, MAX_IMAGE_BYTES, RESIZABLE, ActionResult (+9 more)

### Community 23 - "State Migrations"
Cohesion: 0.26
Nodes (21): arrayField(), assertUnique(), AUDIT_ACTIONS, ELIGIBILITY, fail(), isRecord(), MigrationError, MIGRATIONS (+13 more)

### Community 24 - "App TypeScript Config"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, jsx, lib, module, moduleDetection, moduleResolution, noEmit (+13 more)

### Community 25 - "Draw Animation Sequence"
Cohesion: 0.22
Nodes (16): DrawSequenceAction, drawSequenceReducer(), DrawSequenceState, DrawTiming, endPhaseFor(), getDrawTiming(), initialDrawSequence, isAnimatingPhase() (+8 more)

### Community 26 - "Presentation Stage"
Cohesion: 0.19
Nodes (15): DrawBlock, drawBlockMessage(), drawBlockOf(), drawErrorMessage(), sampleFillerNames(), activateFocusedControl(), Corner(), endView() (+7 more)

### Community 27 - "Winner Reveal and Batches"
Cohesion: 0.15
Nodes (16): motion@^15.0.2, motion, BatchSummary(), BatchSummaryProps, Layout, layoutFor(), DrawPhase, StageView (+8 more)

### Community 28 - "Detail Dialogs and Dates"
Cohesion: 0.28
Nodes (14): Badge, ParticipantDetailsDialog(), Row(), AuditLog(), DESTRUCTIVE, shortBatchId(), DetailsBody(), Row() (+6 more)

### Community 29 - "Node TypeScript Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, lib, module, moduleDetection, moduleResolution, noEmit, noUnusedLocals (+9 more)

### Community 30 - "Workbook Writing and Download"
Cohesion: 0.24
Nodes (12): xlsx, xlsxFile(), SheetData, HEAD, run(), sheetOf(), downloadBlob(), downloadWorkbook() (+4 more)

### Community 31 - "Event Store Tests"
Cohesion: 0.16
Nodes (10): otherWindow(), seed(), store(), EventStoreHook, PERSIST_DEBOUNCE_MS, created, hydrated(), seeded() (+2 more)

### Community 32 - "Sample Data and Template"
Cohesion: 0.21
Nodes (13): asciiSlug(), at(), buildSampleWorkbook(), FAMILY_NAMES, generateSampleParticipants(), GIVEN_NAMES, MIDDLE_NAMES, SAMPLE_DEPARTMENTS (+5 more)

### Community 33 - "Excel Column Mapping"
Cohesion: 0.26
Nodes (10): FIELD_KEYS, FieldKey, HEADER_SYNONYMS, autoMap(), Candidate, containsTokens(), emptyMapping(), sameTokens() (+2 more)

### Community 34 - "Toast Notifications"
Cohesion: 0.24
Nodes (10): barColor, Toaster(), toast, TOAST_DURATION_MS, ToastItem, ToastOptions, ToastState, ToastTone (+2 more)

### Community 35 - "Import Row Validation"
Cohesion: 0.27
Nodes (10): ColumnMapping, cellAt(), ImportIssue, ImportIssueCode, ImportIssueField, ImportStats, nameDeptKey(), validateRows() (+2 more)

### Community 36 - "Store Persistence Internals"
Cohesion: 0.24
Nodes (12): adoptStored(), cancelTimer(), canPersist(), drawExclusively(), exclusive(), flushQueue(), isStale(), save() (+4 more)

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
Cohesion: 0.25
Nodes (4): csv, outDir, root, sample

### Community 43 - "Confetti and Reduced Motion"
Cohesion: 0.33
Nodes (5): COLORS, Confetti(), ConfettiProps, Piece, rand()

### Community 44 - "Roulette Animation"
Cohesion: 0.52
Nodes (5): easeOutCubic(), Roulette(), RouletteProps, buildReel(), rouletteSteps()

### Community 45 - "Fullscreen Control"
Cohesion: 0.53
Nodes (5): FullscreenControls, getSnapshot(), isSupported(), subscribe(), useFullscreen()

## Knowledge Gaps
- **3 isolated node(s):** `Goals and non-goals`, `MVP definition of done`, `Favicon: Gold Star on Black Tile`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 258 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `filemap.md (file index)` connect `Project Docs and Design` to `App Shell and Dashboard`, `Page and Component Tests`, `Event State and Backup`, `Shared UI Components`, `IndexedDB Storage and Sync`, `Draw Commands and Engine`, `End-to-End Tests`, `Forms and Settings UI`, `Tables and Import Wizard`, `Runtime Dependencies`, `Excel Result Exports`, `Random Draw and Audit`, `Participant List and Search`, `Prize Management`, `Sound Engine`, `Spreadsheet Parsing`, `Prize Eligibility and Types`, `Winners Page Actions`, `Event Store and Images`, `State Migrations`, `Draw Animation Sequence`, `Presentation Stage`, `Excel Column Mapping`, `Import Row Validation`, `ESLint Config`, `Keyboard Shortcuts`, `Vite Config`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createEventStore()` (e.g. with `.getImage()` and `.listen()`) actually correct?**
  _`createEventStore()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Goals and non-goals`, `MVP definition of done`, `Favicon: Gold Star on Black Tile` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App Shell and Dashboard` be split into smaller, more focused modules?**
  _Cohesion score 0.08071135430916553 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Shared UI Components` to `App Shell and Dashboard`, `Project Docs and Design`, `Layout and Translation`, `Page and Component Tests`, `Keyboard Shortcuts`, `Forms and Settings UI`, `Tables and Import Wizard`, `Confetti and Reduced Motion`, `Runtime Dependencies`, `Roulette Animation`, `Fullscreen Control`, `Participant List and Search`, `Prize Management`, `Winners Page Actions`, `Draw Animation Sequence`, `Presentation Stage`, `Detail Dialogs and Dates`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `Project Docs and Design` be split into smaller, more focused modules?**
  _Cohesion score 0.05502392344497608 - nodes in this community are weakly interconnected._
- **Why does `SPEC.md (Luxury Lucky Draw specification)` connect `Project Docs and Design` to `App Shell and Dashboard`, `Event State and Backup`, `Shared UI Components`, `Draw Commands and Engine`, `Forms and Settings UI`, `Confetti and Reduced Motion`, `Random Draw and Audit`, `Participant List and Search`, `Prize Management`, `Prize Eligibility and Types`, `Winners Page Actions`, `Event Store and Images`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._