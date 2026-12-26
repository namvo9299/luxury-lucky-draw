// Event store (SPEC §7): holds EventState + UI flags; every mutation goes through the
// pure services in `services/draw`, then persists to IndexedDB.
//
// Persistence:
//  - Any change of `data` schedules a write at most 150 ms later (not re-armed by later
//    changes, so a burst of edits cannot postpone saving indefinitely).
//  - Writes are serialized: never two saveState calls at once; while one runs, exactly
//    one follow-up is queued and writes the latest data when it starts.
//  - `draw` saves the result before it appears in `data` (the reveal shows a stored result).
//  - Nothing is written before hydration, while unreadable stored data awaits the
//    operator's decision (recoveryError), or when loading from storage failed (so a
//    transient failure can never overwrite real data with an empty state).
//
// Several windows of one browser share the database:
//  - Every save names the revision this window last loaded or saved. When another window
//    saved since, nothing is written: the stored state is adopted, the local change is
//    dropped and `conflictCount` goes up (the UI tells the user to repeat it).
//  - After a save the other windows are told over a SyncChannel and adopt the stored state;
//    the revision is also checked when a window becomes visible or focused. Adopting sets
//    `lastSaved` with `data`, so it never schedules a write.
import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { createEmptyState } from '@/constants'
import {
  addParticipants as addParticipantsCmd,
  addPrize as addPrizeCmd,
  appendAudit,
  commitDraw,
  cryptoRng,
  mergeBatch,
  newEvent as newEventCmd,
  planDraw,
  removeParticipant as removeParticipantCmd,
  removePrize as removePrizeCmd,
  reorderPrizes as reorderPrizesCmd,
  resetAllResults as resetAllResultsCmd,
  resetPrize as resetPrizeCmd,
  setCurrentPrize as setCurrentPrizeCmd,
  setPrizeEnabled as setPrizeEnabledCmd,
  undoLastBatch as undoLastBatchCmd,
  updateEventInfo as updateEventInfoCmd,
  updateParticipant as updateParticipantCmd,
  updatePrefs as updatePrefsCmd,
  updatePrize as updatePrizeCmd,
  type ParticipantPatch,
  type PrizeInput,
  type PrizePatch,
  type Rng,
} from '@/services/draw'
import { exportBackup as exportBackupFile, parseBackup, referencedImageIds, restoreBackup } from '@/services/storage/backup'
import { conflictError, createIdbStorage, StorageError, toStorageError, type StorageAdapter } from '@/services/storage/db'
import { BACKGROUND_MAX_DIM, MAX_BACKGROUND_BYTES, downscaleImage, validateImageFile, type ImageValidationError } from '@/services/storage/images'
import { loadInitialState } from '@/services/storage/repository'
import { createSyncChannel, type SyncChannel } from '@/services/storage/sync'
import type {
  CommandError,
  DrawError,
  EventInfo,
  EventState,
  ID,
  Participant,
  Prefs,
  Prize,
  Result,
  WinnerRecord,
} from '@/types'
import { nowIso } from '@/utils/dates'
import { err, ok } from '@/utils/result'

export const PERSIST_DEBOUNCE_MS = 150
/** Unreferenced images younger than this may belong to an upload another window has not saved yet. */
export const ORPHAN_IMAGE_AGE_MS = 60 * 60 * 1000

/** Simplified result for actions whose new state the UI reads from the store anyway. */
export type ActionResult<E = CommandError> = { ok: true } | { ok: false; error: E }

/** Another window changed the event first: the latest data was loaded and the change was not made. */
export type StateChangedError = { code: 'STATE_CHANGED' }

export type DrawActionError = DrawError | { code: 'DRAW_IN_PROGRESS' } | StateChangedError

export type DrawActionResult =
  | {
      ok: true
      batchId: ID
      records: WinnerRecord[]
      /** Set when the draw was recorded in memory but could not be saved: warn loudly. */
      persistError?: string
    }
  | { ok: false; error: DrawActionError }

export type ImageActionError =
  | ImageValidationError
  | { code: 'PRIZE_NOT_FOUND'; prizeId: ID }
  | { code: 'STORAGE_ERROR'; message: string }
  | StateChangedError

export interface EventStoreState {
  data: EventState
  hydrated: boolean
  /** Stored data exists but could not be read; nothing is saved until resolved. */
  recoveryError?: string
  /** The unreadable stored value (for "Download raw data"). */
  corruptRaw?: unknown
  drawInFlight: boolean
  /** Last persistence failure (cleared by the next successful save). */
  lastSaveError?: string
  /** How many times local changes were dropped because another window saved first. */
  conflictCount: number
  /** The state last adopted from another window; `data` is this object until a local change. */
  adoptedData?: EventState
}

export interface EventStoreActions {
  /** Loads stored state once; later calls return the same promise. */
  hydrate(): Promise<void>

  // results
  /** Saves the result, then shows it. All or nothing: fails with STATE_CHANGED when another window saved first. */
  draw(prizeId: ID, count: number): Promise<DrawActionResult>
  undoLastBatch(): ActionResult
  resetPrize(prizeId: ID): ActionResult
  resetAllResults(): ActionResult
  /** Starts a new event; deletes images no longer referenced. */
  newEvent(opts: { keepParticipants: boolean }): Promise<ActionResult<StateChangedError>>

  // participants
  addParticipants(
    participants: readonly Participant[],
    action?: 'import-participants' | 'participant-add',
  ): { added: Participant[]; skipped: Participant[] }
  importParticipants(participants: readonly Participant[]): { added: number; skipped: number }
  updateParticipant(participantId: ID, patch: ParticipantPatch): ActionResult
  removeParticipant(participantId: ID): ActionResult

  // prizes
  addPrize(input: PrizeInput): Result<{ prize: Prize }, CommandError>
  updatePrize(prizeId: ID, patch: PrizePatch): ActionResult
  /** Removes the prize and its winners, then deletes its image. */
  removePrize(prizeId: ID): Promise<ActionResult<CommandError | StateChangedError>>
  reorderPrizes(orderedIds: readonly ID[]): ActionResult
  setPrizeEnabled(prizeId: ID, enabled: boolean): ActionResult
  setCurrentPrize(prizeId: ID | undefined): ActionResult
  /** Validates, downscales and stores the image (null removes it); deletes the replaced image. */
  setPrizeImage(prizeId: ID, file: Blob | null): Promise<ActionResult<ImageActionError>>

  // event & prefs
  updateEventInfo(patch: Partial<EventInfo>): ActionResult
  setEventLogo(file: Blob | null): Promise<ActionResult<ImageActionError>>
  /** Like the logo, for the picture behind the wheel. */
  setEventBackground(file: Blob | null): Promise<ActionResult<ImageActionError>>
  /** Stores the music for the spin (null: back to the built-in one). The caller checks that it can be played. */
  setEventMusic(file: Blob | null, name?: string): Promise<ActionResult<ImageActionError>>
  updatePrefs(patch: Partial<Prefs>): ActionResult

  // images
  getImage(imageId: ID): Promise<Blob | undefined>

  // backup / reset
  exportBackup(): Promise<Blob>
  /** Parses, restores and loads a backup file (the caller confirms beforehand). */
  importBackup(file: Blob): Promise<Result<{ state: EventState }, string>>
  /** Deletes all stored data (state + images) and starts from an empty state. Also "Start fresh" after a recovery error. */
  resetApplication(): Promise<void>

  // persistence
  /** Schedules a debounced write of the current data. */
  schedulePersist(): void
  /**
   * Writes the current data now; resolves after the transaction commits. Rejects with
   * StorageError (kind `conflict` when the change was dropped because another window saved first).
   */
  flushPersist(): Promise<void>
  /** Adopts the stored state if another window saved since this one last loaded or saved. */
  syncFromStorage(): Promise<void>
  /** Cancels timers and closes the sync channel (tests). */
  dispose(): void
}

export type EventStore = EventStoreState & EventStoreActions
export type EventStoreHook = UseBoundStore<StoreApi<EventStore>>

function toActionResult<E>(r: Result<unknown, E>): ActionResult<E> {
  return r.ok ? { ok: true } : r
}

/**
 * Builds an event store over a storage adapter. Tests inject an adapter on a fresh
 * fake-indexeddb database, a seeded rng and a fixed clock.
 */
export function createEventStore(
  storage: StorageAdapter,
  rng: Rng = cryptoRng,
  clock: () => string = nowIso,
  channel?: SyncChannel,
): EventStoreHook {
  let hydratePromise: Promise<void> | null = null
  /** Why writes are refused (load failure); undefined when writes are allowed. */
  let persistBlocked: string | undefined
  /** Last data object known to be in storage (or loaded from it). */
  let lastSaved: EventState | undefined
  /** Revision of the stored state this window last loaded or saved. */
  let revision = 0
  /** Counts whole replacements of `data` (adopted, imported or reset). */
  let epoch = 0
  let syncQueued: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<void> | null = null
  let followUp: Promise<void> | null = null
  /** Exclusive storage operation (draw, adoption, backup import, reset) that writes must wait for. */
  let exclusiveOp: Promise<void> | null = null

  const store = create<EventStore>()((set, get) => {
    // ------------------------------------------------------------ persistence

    function canPersist(): boolean {
      const s = get()
      return s.hydrated && s.recoveryError === undefined && persistBlocked === undefined
    }

    function cancelTimer(): void {
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
      }
    }

    /** Why nothing may be written now; undefined when writes are allowed. */
    function writeRefusal(): StorageError | undefined {
      if (persistBlocked !== undefined) return new StorageError('unavailable', persistBlocked)
      if (get().recoveryError !== undefined) {
        return new StorageError('unknown', 'Saving is paused until the unreadable stored data is resolved.')
      }
      return undefined
    }

    /** Replaces `data` with what is stored. Unsaved local changes are dropped and reported. */
    async function adoptStored(): Promise<void> {
      const loaded = await loadInitialState(storage)
      const dropped = get().data !== lastSaved
      cancelTimer()
      revision = loaded.revision
      lastSaved = loaded.state
      epoch++
      set((s) => ({
        data: loaded.state,
        adoptedData: loaded.state,
        recoveryError: loaded.recoveryError,
        corruptRaw: loaded.corruptRaw,
        lastSaveError: undefined,
        conflictCount: s.conflictCount + (dropped ? 1 : 0),
      }))
    }

    /** True when another window saved since this one last loaded or saved. */
    async function isStale(): Promise<boolean> {
      return persistBlocked === undefined && (await storage.loadRevision()) !== revision
    }

    /** Writes one snapshot. On a conflict the stored state is adopted before this throws. */
    async function save(snapshot: EventState): Promise<void> {
      try {
        revision = await storage.saveState(snapshot, revision)
      } catch (e) {
        const error = toStorageError(e)
        if (error.kind === 'conflict') {
          try {
            await adoptStored()
          } catch (loadError) {
            // Still stale: later saves conflict again, so nothing can be overwritten.
            set({ lastSaveError: toStorageError(loadError).message })
          }
        } else {
          set({ lastSaveError: error.message })
        }
        throw error
      }
      lastSaved = snapshot
      channel?.post(revision)
      if (get().lastSaveError !== undefined) set({ lastSaveError: undefined })
    }

    function startWrite(): Promise<void> {
      const p: Promise<void> = save(get().data).finally(() => {
        if (inFlight === p) inFlight = null
      })
      inFlight = p
      return p
    }

    async function flushPersist(): Promise<void> {
      const before = get().conflictCount
      await flushQueue()
      // The change may have been dropped by an operation this call was queued behind.
      if (get().conflictCount !== before) throw conflictError()
    }

    function flushQueue(): Promise<void> {
      cancelTimer()
      if (exclusiveOp) return exclusiveOp.then(flushQueue)
      const s = get()
      if (!s.hydrated) return Promise.resolve()
      const refusal = writeRefusal()
      if (refusal) return Promise.reject(refusal)
      if (inFlight) {
        if (!followUp) {
          followUp = inFlight
            .catch(() => undefined)
            .then(() => {
              followUp = null
              if (get().data === lastSaved) return
              return startWrite()
            })
        }
        return followUp
      }
      if (s.data === lastSaved) return Promise.resolve()
      return startWrite()
    }

    function schedulePersist(): void {
      if (timer !== undefined || !canPersist()) return
      timer = setTimeout(() => {
        timer = undefined
        flushPersist().catch(() => undefined) // failure is reported via lastSaveError
      }, PERSIST_DEBOUNCE_MS)
    }

    /** Runs a storage operation alone, after pending writes drain. */
    async function exclusive<T>(fn: () => Promise<T>): Promise<T> {
      while (exclusiveOp) await exclusiveOp.catch(() => undefined)
      cancelTimer()
      let release: () => void = () => {}
      exclusiveOp = new Promise<void>((resolve) => {
        release = resolve
      })
      try {
        while (inFlight || followUp) await (followUp ?? inFlight)?.catch(() => undefined)
        return await fn()
      } finally {
        exclusiveOp = null
        release()
        // Changes made meanwhile, or before an operation that did not save or replace them.
        if (get().data !== lastSaved) schedulePersist()
      }
    }

    function syncFromStorage(): Promise<void> {
      if (!hydratePromise) return Promise.resolve() // nothing loaded yet: hydration reads the latest
      syncQueued ??= hydratePromise
        .then(() =>
          exclusive(async () => {
            syncQueued = null // a message arriving from here on needs a new check
            if (await isStale()) await adoptStored()
          }),
        )
        .catch(() => undefined) // checked again on the next message or focus, and by every save
      return syncQueued
    }

    // ------------------------------------------------------------ helpers

    /** Applies a pure command; on success replaces data (the subscription persists it). */
    function apply<E>(fn: (s: EventState) => Result<EventState, E>): ActionResult<E> {
      const r = fn(get().data)
      if (r.ok && r.value !== get().data) set({ data: r.value })
      return toActionResult(r)
    }

    function applyState(fn: (s: EventState) => EventState): ActionResult<never> {
      const next = fn(get().data)
      if (next !== get().data) set({ data: next })
      return { ok: true }
    }

    /**
     * Deletes the given images unless the stored state or an unsaved local change uses them.
     * `lastSaved` is the stored state only while the revision matches, so the adapter checks
     * it in the deleting transaction: a stale window deletes nothing.
     */
    async function deleteUnusedImages(ids: readonly (ID | undefined)[]): Promise<void> {
      try {
        await exclusive(async () => {
          const used = new Set([...(lastSaved ? referencedImageIds(lastSaved) : []), ...referencedImageIds(get().data)])
          const unused = ids.filter((id): id is ID => id !== undefined && !used.has(id))
          if (unused.length > 0) await storage.deleteImages(unused, revision)
        })
      } catch {
        // best effort: an orphan image only costs space
      }
    }

    /**
     * Saves the change just applied, then deletes the images it replaced. When another window
     * saved first the change is gone: deletes the newly stored image instead and fails.
     */
    async function saveThenClean(
      replaced: readonly (ID | undefined)[],
      added?: ID,
    ): Promise<{ ok: true } | { ok: false; error: StateChangedError }> {
      try {
        await flushPersist()
      } catch (e) {
        if (toStorageError(e).kind !== 'conflict') return { ok: true } // reported via lastSaveError
        await deleteUnusedImages([added])
        return { ok: false, error: { code: 'STATE_CHANGED' } }
      }
      await deleteUnusedImages(replaced)
      return { ok: true }
    }

    /** Images left behind by interrupted uploads. Recent ones may still be about to be saved. */
    async function oldImageIds(): Promise<ID[]> {
      try {
        return await storage.listImageIds(new Date(Date.now() - ORPHAN_IMAGE_AGE_MS).toISOString())
      } catch {
        return []
      }
    }

    async function storeImage(file: Blob, maxBytes?: number, maxDim?: number): Promise<Result<ID, ImageActionError>> {
      const valid = validateImageFile(file, maxBytes)
      if (!valid.ok) return valid
      return storeFile(() => downscaleImage(file, maxDim))
    }

    async function storeFile(read: () => Blob | Promise<Blob>): Promise<Result<ID, ImageActionError>> {
      try {
        return ok(await storage.putImage(await read()))
      } catch (e) {
        return err({ code: 'STORAGE_ERROR', message: toStorageError(e).message })
      }
    }

    /** Puts a file just stored in an event field (undefined clears it), then deletes the one it replaced. */
    function setEventFile(
      key: 'logoImageId' | 'backgroundImageId' | 'musicId',
      stored: ID | undefined,
      extra: Partial<EventInfo> = {},
    ): Promise<ActionResult<ImageActionError>> {
      const previous = get().data.event[key]
      applyState((s) => updateEventInfoCmd(s, { ...extra, [key]: stored }))
      return saveThenClean([previous], stored)
    }

    /** Draw body; runs alone (see `exclusive`). `seen` is the epoch when the operator pressed Draw. */
    async function drawExclusively(prizeId: ID, count: number, seen: number): Promise<DrawActionResult> {
      const stateChanged: DrawActionResult = { ok: false, error: { code: 'STATE_CHANGED' } }
      let stale = false
      try {
        stale = await isStale()
      } catch {
        // Storage trouble: saving below reports it.
      }
      if (stale) {
        try {
          await adoptStored()
        } catch (loadError) {
          set({ lastSaveError: toStorageError(loadError).message })
        }
        return stateChanged // also when loading failed: `data` is known to be outdated
      }
      // Never draw from data the operator had not seen when pressing Draw.
      if (epoch !== seen) return stateChanged

      const base = get().data
      const plan = planDraw(base, prizeId, count, rng)
      if (!plan.ok) return plan
      const committed = commitDraw(base, plan.value, clock())
      if (!committed.ok) return committed
      const recorded = committed.value
      const { batchId } = plan.value
      const records = recorded.winners.filter((w) => w.batchId === batchId)

      let persistError: string | undefined
      try {
        const refusal = writeRefusal()
        if (refusal) throw refusal
        await save(recorded)
      } catch (e) {
        const error = toStorageError(e)
        if (error.kind === 'conflict') return stateChanged
        persistError = error.message
        if (get().lastSaveError === undefined) set({ lastSaveError: persistError })
      }

      // Only now does the batch enter `data`, under edits made here while it was being saved.
      const edited = get().data
      const merged = edited === base ? recorded : mergeBatch(edited, recorded, batchId)
      if (merged) set({ data: merged })
      else set((s) => ({ data: recorded, conflictCount: s.conflictCount + 1 }))
      return persistError === undefined ? { ok: true, batchId, records } : { ok: true, batchId, records, persistError }
    }

    // ------------------------------------------------------------ store

    return {
      data: createEmptyState(),
      hydrated: false,
      drawInFlight: false,
      conflictCount: 0,

      hydrate() {
        if (!hydratePromise) {
          hydratePromise = (async () => {
            try {
              const loaded = await loadInitialState(storage)
              revision = loaded.revision
              lastSaved = loaded.state
              set({
                data: loaded.state,
                hydrated: true,
                recoveryError: loaded.recoveryError,
                corruptRaw: loaded.corruptRaw,
              })
            } catch (e) {
              persistBlocked = `${toStorageError(e, 'unavailable').message} Changes will not be saved.`
              set({ hydrated: true, lastSaveError: persistBlocked })
            }
          })()
        }
        return hydratePromise
      },

      // ---------------------------------------------------------- results

      async draw(prizeId, count) {
        // Synchronous guard: the flag is set before the first await.
        if (get().drawInFlight) return { ok: false, error: { code: 'DRAW_IN_PROGRESS' } }
        set({ drawInFlight: true })
        try {
          if (!get().hydrated) await get().hydrate()
          const seen = epoch
          return await exclusive(() => drawExclusively(prizeId, count, seen))
        } finally {
          set({ drawInFlight: false })
        }
      },

      undoLastBatch: () => apply((s) => undoLastBatchCmd(s, clock())),
      resetPrize: (prizeId) => apply((s) => resetPrizeCmd(s, prizeId, clock())),
      resetAllResults: () => applyState((s) => resetAllResultsCmd(s, clock())),

      async newEvent(opts) {
        const replaced = referencedImageIds(get().data)
        applyState((s) => newEventCmd(s, opts, clock()))
        const r = await saveThenClean(replaced)
        if (r.ok) await deleteUnusedImages(await oldImageIds())
        return r
      },

      // ---------------------------------------------------------- participants

      addParticipants(participants, action = 'participant-add') {
        const r = addParticipantsCmd(get().data, participants, clock(), action)
        if (r.state !== get().data) set({ data: r.state })
        return { added: r.added, skipped: r.skipped }
      },

      importParticipants(participants) {
        const r = get().addParticipants(participants, 'import-participants')
        return { added: r.added.length, skipped: r.skipped.length }
      },

      updateParticipant: (participantId, patch) => apply((s) => updateParticipantCmd(s, participantId, patch, clock())),
      removeParticipant: (participantId) => apply((s) => removeParticipantCmd(s, participantId, clock())),

      // ---------------------------------------------------------- prizes

      addPrize(input) {
        const r = addPrizeCmd(get().data, input, clock())
        if (!r.ok) return r
        set({ data: r.value.state })
        return ok({ prize: r.value.prize })
      },

      updatePrize: (prizeId, patch) => apply((s) => updatePrizeCmd(s, prizeId, patch, clock())),

      async removePrize(prizeId) {
        const imageId = get().data.prizes.find((p) => p.id === prizeId)?.imageId
        const r = apply((s) => removePrizeCmd(s, prizeId, clock()))
        return r.ok ? saveThenClean([imageId]) : r
      },

      reorderPrizes: (orderedIds) => apply((s) => reorderPrizesCmd(s, orderedIds)),
      setPrizeEnabled: (prizeId, enabled) => apply((s) => setPrizeEnabledCmd(s, prizeId, enabled, clock())),
      setCurrentPrize: (prizeId) => apply((s) => setCurrentPrizeCmd(s, prizeId)),

      async setPrizeImage(prizeId, file) {
        const before = get().data.prizes.find((p) => p.id === prizeId)
        if (!before) return { ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId } }
        if (file === null) {
          const r = apply((s) => updatePrizeCmd(s, prizeId, { imageId: undefined }, clock()))
          if (!r.ok) return { ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId } }
          return saveThenClean([before.imageId])
        }
        const stored = await storeImage(file)
        if (!stored.ok) return stored
        const current = get().data.prizes.find((p) => p.id === prizeId)
        const r = apply((s) => updatePrizeCmd(s, prizeId, { imageId: stored.value }, clock()))
        if (!r.ok || !current) {
          await deleteUnusedImages([stored.value])
          return { ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId } }
        }
        return saveThenClean([current.imageId], stored.value)
      },

      // ---------------------------------------------------------- event & prefs

      updateEventInfo: (patch) => applyState((s) => updateEventInfoCmd(s, patch)),
      updatePrefs: (patch) => applyState((s) => updatePrefsCmd(s, patch)),

      async setEventLogo(file) {
        if (file === null) return setEventFile('logoImageId', undefined)
        const stored = await storeImage(file)
        return stored.ok ? setEventFile('logoImageId', stored.value) : stored
      },

      async setEventBackground(file) {
        if (file === null) return setEventFile('backgroundImageId', undefined)
        const stored = await storeImage(file, MAX_BACKGROUND_BYTES, BACKGROUND_MAX_DIM)
        return stored.ok ? setEventFile('backgroundImageId', stored.value) : stored
      },

      async setEventMusic(file, name) {
        if (file === null) return setEventFile('musicId', undefined, { musicName: undefined })
        const stored = await storeFile(() => file)
        return stored.ok ? setEventFile('musicId', stored.value, { musicName: name }) : stored
      },

      getImage: (imageId) => storage.getImage(imageId),

      // ---------------------------------------------------------- backup / reset

      exportBackup: () => exportBackupFile(get().data, storage, clock()),

      async importBackup(file) {
        let text: string
        try {
          text = await file.text()
        } catch {
          return err('The backup file could not be read.')
        }
        const parsed = await parseBackup(text)
        if (!parsed.ok) return parsed
        const s = parsed.value.state
        const state = appendAudit(
          s,
          'import-backup',
          `Restored backup (${s.participants.length} participant(s), ${s.prizes.length} prize(s), ${s.winners.length} winner(s))`,
          clock(),
        )
        try {
          await exclusive(async () => {
            revision = await restoreBackup(storage, { state, images: parsed.value.images })
            lastSaved = state
            persistBlocked = undefined
            epoch++
            channel?.post(revision)
            set({ data: state, recoveryError: undefined, corruptRaw: undefined, lastSaveError: undefined })
          })
        } catch (e) {
          return err(toStorageError(e).message)
        }
        return ok({ state })
      },

      async resetApplication() {
        await exclusive(async () => {
          revision = await storage.clearAll()
          const fresh = createEmptyState()
          lastSaved = fresh // nothing stored ≡ empty state
          persistBlocked = undefined
          epoch++
          channel?.post(revision)
          set({ data: fresh, recoveryError: undefined, corruptRaw: undefined, lastSaveError: undefined })
        })
      },

      // ---------------------------------------------------------- persistence

      schedulePersist,
      flushPersist,
      syncFromStorage,
      dispose() {
        cancelTimer()
        unsubscribe()
        channel?.close()
      },
    }
  })

  const unsubscribe = store.subscribe((s, prev) => {
    if (s.data !== prev.data && s.data !== lastSaved) s.schedulePersist()
  })

  channel?.listen((stored) => {
    if (stored !== revision) void store.getState().syncFromStorage()
  })

  return store
}

/**
 * Best-effort flush when the page is hidden or unloaded, and a check for changes made in
 * another window when it is shown or focused again (singleton only).
 */
export function registerLifecycle(store: EventStoreHook, target: Window = window): () => void {
  const flush = () => {
    store
      .getState()
      .flushPersist()
      .catch(() => undefined)
  }
  const sync = () => void store.getState().syncFromStorage()
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush()
    else sync()
  }
  target.addEventListener('pagehide', flush)
  target.addEventListener('focus', sync)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    target.removeEventListener('pagehide', flush)
    target.removeEventListener('focus', sync)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

/** App-wide store over the `luckydraw` IndexedDB database. */
export const useEventStore: EventStoreHook = createEventStore(createIdbStorage(), undefined, undefined, createSyncChannel())

if (typeof window !== 'undefined') registerLifecycle(useEventStore)
