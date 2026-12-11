// Event store (SPEC §7): holds EventState + UI flags; every mutation goes through the
// pure services in `services/draw`, then persists to IndexedDB.
//
// Persistence:
//  - Any change of `data` schedules a write at most 150 ms later (not re-armed by later
//    changes, so a burst of edits cannot postpone saving indefinitely).
//  - Writes are serialized: never two saveState calls at once; while one runs, exactly
//    one follow-up is queued and writes the latest data when it starts.
//  - `draw` awaits the write before resolving (the reveal shows a stored result).
//  - Nothing is written before hydration, while unreadable stored data awaits the
//    operator's decision (recoveryError), or when loading from storage failed (so a
//    transient failure can never overwrite real data with an empty state).
import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { createEmptyState } from '@/constants'
import {
  addParticipants as addParticipantsCmd,
  addPrize as addPrizeCmd,
  appendAudit,
  commitDraw,
  cryptoRng,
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
import { createIdbStorage, StorageError, toStorageError, type StorageAdapter } from '@/services/storage/db'
import { downscaleImage, validateImageFile, type ImageValidationError } from '@/services/storage/images'
import { loadInitialState } from '@/services/storage/repository'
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

/** Simplified result for actions whose new state the UI reads from the store anyway. */
export type ActionResult<E = CommandError> = { ok: true } | { ok: false; error: E }

export type DrawActionError = DrawError | { code: 'DRAW_IN_PROGRESS' }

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
}

export interface EventStoreActions {
  /** Loads stored state once; later calls return the same promise. */
  hydrate(): Promise<void>

  // results
  draw(prizeId: ID, count: number): Promise<DrawActionResult>
  undoLastBatch(): ActionResult
  resetPrize(prizeId: ID): ActionResult
  resetAllResults(): ActionResult
  /** Starts a new event; deletes images no longer referenced. */
  newEvent(opts: { keepParticipants: boolean }): Promise<ActionResult>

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
  removePrize(prizeId: ID): Promise<ActionResult>
  reorderPrizes(orderedIds: readonly ID[]): ActionResult
  setPrizeEnabled(prizeId: ID, enabled: boolean): ActionResult
  setCurrentPrize(prizeId: ID | undefined): ActionResult
  /** Validates, downscales and stores the image (null removes it); deletes the replaced image. */
  setPrizeImage(prizeId: ID, file: Blob | null): Promise<ActionResult<ImageActionError>>

  // event & prefs
  updateEventInfo(patch: Partial<EventInfo>): ActionResult
  setEventLogo(file: Blob | null): Promise<ActionResult<ImageActionError>>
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
  /** Writes the current data now; resolves after the transaction commits. Rejects with StorageError. */
  flushPersist(): Promise<void>
  /** Cancels timers (tests). */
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
export function createEventStore(storage: StorageAdapter, rng: Rng = cryptoRng, clock: () => string = nowIso): EventStoreHook {
  let hydratePromise: Promise<void> | null = null
  /** Why writes are refused (load failure); undefined when writes are allowed. */
  let persistBlocked: string | undefined
  /** Last data object known to be in storage (or loaded from it). */
  let lastSaved: EventState | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<void> | null = null
  let followUp: Promise<void> | null = null
  /** Exclusive storage operation (backup import, reset) that writes must wait for. */
  let exclusiveOp: Promise<void> | null = null
  /** Image uploads in progress; the orphan sweep is skipped while > 0. */
  let pendingUploads = 0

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

    function startWrite(): Promise<void> {
      const snapshot = get().data
      const p: Promise<void> = storage
        .saveState(snapshot)
        .then(
          () => {
            lastSaved = snapshot
            if (get().lastSaveError !== undefined) set({ lastSaveError: undefined })
          },
          (e: unknown) => {
            const se = toStorageError(e)
            set({ lastSaveError: se.message })
            throw se
          },
        )
        .finally(() => {
          if (inFlight === p) inFlight = null
        })
      inFlight = p
      return p
    }

    function flushPersist(): Promise<void> {
      cancelTimer()
      if (exclusiveOp) return exclusiveOp.then(flushPersist, flushPersist)
      const s = get()
      if (!s.hydrated) return Promise.resolve()
      if (persistBlocked !== undefined) return Promise.reject(new StorageError('unavailable', persistBlocked))
      if (s.recoveryError !== undefined) {
        return Promise.reject(new StorageError('unknown', 'Saving is paused until the unreadable stored data is resolved.'))
      }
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

    /** Runs a storage operation that replaces stored data, after pending writes drain. */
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
      }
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

    /** After the current data is saved, deletes stored images it no longer references. */
    async function sweepImages(): Promise<void> {
      try {
        await flushPersist()
        if (pendingUploads > 0) return
        const ids = await storage.listImageIds()
        if (pendingUploads > 0) return
        const keep = new Set(referencedImageIds(get().data))
        for (const id of ids) if (!keep.has(id)) await storage.deleteImage(id)
      } catch {
        // best effort: an orphan image only costs space
      }
    }

    /** Deletes one image after the data no longer referencing it is saved. */
    async function deleteReplacedImage(id: ID | undefined): Promise<void> {
      if (!id) return
      try {
        await flushPersist()
        if (referencedImageIds(get().data).includes(id)) return
        await storage.deleteImage(id)
      } catch {
        // best effort
      }
    }

    async function storeImage(file: Blob): Promise<Result<ID, ImageActionError>> {
      const valid = validateImageFile(file)
      if (!valid.ok) return valid
      try {
        const blob = await downscaleImage(file)
        return ok(await storage.putImage(blob))
      } catch (e) {
        return err({ code: 'STORAGE_ERROR', message: toStorageError(e).message })
      }
    }

    async function discardImage(id: ID): Promise<void> {
      try {
        await storage.deleteImage(id)
      } catch {
        // best effort
      }
    }

    // ------------------------------------------------------------ store

    return {
      data: createEmptyState(),
      hydrated: false,
      drawInFlight: false,

      hydrate() {
        if (!hydratePromise) {
          hydratePromise = (async () => {
            try {
              const loaded = await loadInitialState(storage)
              lastSaved = loaded.recoveryError === undefined ? loaded.state : undefined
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
          const plan = planDraw(get().data, prizeId, count, rng)
          if (!plan.ok) return plan
          const committed = commitDraw(get().data, plan.value, clock())
          if (!committed.ok) return committed
          set({ data: committed.value })
          const records = committed.value.winners.filter((w) => w.batchId === plan.value.batchId)
          let persistError: string | undefined
          try {
            await flushPersist()
          } catch (e) {
            persistError = toStorageError(e).message
            if (get().lastSaveError === undefined) set({ lastSaveError: persistError })
          }
          return persistError === undefined
            ? { ok: true, batchId: plan.value.batchId, records }
            : { ok: true, batchId: plan.value.batchId, records, persistError }
        } finally {
          set({ drawInFlight: false })
        }
      },

      undoLastBatch: () => apply((s) => undoLastBatchCmd(s, clock())),
      resetPrize: (prizeId) => apply((s) => resetPrizeCmd(s, prizeId, clock())),
      resetAllResults: () => applyState((s) => resetAllResultsCmd(s, clock())),

      async newEvent(opts) {
        applyState((s) => newEventCmd(s, opts, clock()))
        await sweepImages()
        return { ok: true }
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
        if (r.ok) await deleteReplacedImage(imageId)
        return r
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
          await deleteReplacedImage(before.imageId)
          return { ok: true }
        }
        pendingUploads++
        try {
          const stored = await storeImage(file)
          if (!stored.ok) return stored
          const current = get().data.prizes.find((p) => p.id === prizeId)
          const r = apply((s) => updatePrizeCmd(s, prizeId, { imageId: stored.value }, clock()))
          if (!r.ok || !current) {
            await discardImage(stored.value)
            return { ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId } }
          }
          await deleteReplacedImage(current.imageId)
          return { ok: true }
        } finally {
          pendingUploads--
        }
      },

      // ---------------------------------------------------------- event & prefs

      updateEventInfo: (patch) => applyState((s) => updateEventInfoCmd(s, patch)),
      updatePrefs: (patch) => applyState((s) => updatePrefsCmd(s, patch)),

      async setEventLogo(file) {
        if (file === null) {
          const previous = get().data.event.logoImageId
          applyState((s) => updateEventInfoCmd(s, { logoImageId: undefined }))
          await deleteReplacedImage(previous)
          return { ok: true }
        }
        pendingUploads++
        try {
          const stored = await storeImage(file)
          if (!stored.ok) return stored
          const previous = get().data.event.logoImageId
          applyState((s) => updateEventInfoCmd(s, { logoImageId: stored.value }))
          await deleteReplacedImage(previous)
          return { ok: true }
        } finally {
          pendingUploads--
        }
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
            await restoreBackup(storage, { state, images: parsed.value.images })
            lastSaved = state
            persistBlocked = undefined
            set({ data: state, recoveryError: undefined, corruptRaw: undefined, lastSaveError: undefined })
          })
        } catch (e) {
          return err(toStorageError(e).message)
        }
        return ok({ state })
      },

      async resetApplication() {
        await exclusive(async () => {
          await storage.clearAll()
          const fresh = createEmptyState()
          lastSaved = fresh // nothing stored ≡ empty state
          persistBlocked = undefined
          set({ data: fresh, recoveryError: undefined, corruptRaw: undefined, lastSaveError: undefined })
        })
      },

      // ---------------------------------------------------------- persistence

      schedulePersist,
      flushPersist,
      dispose() {
        cancelTimer()
        unsubscribe()
      },
    }
  })

  const unsubscribe = store.subscribe((s, prev) => {
    if (s.data !== prev.data && s.data !== lastSaved) s.schedulePersist()
  })

  return store
}

/** Best-effort flush when the page is hidden or unloaded (singleton only). */
export function registerLifecycleFlush(store: EventStoreHook, target: Window = window): () => void {
  const flush = () => {
    store
      .getState()
      .flushPersist()
      .catch(() => undefined)
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush()
  }
  target.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    target.removeEventListener('pagehide', flush)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

/** App-wide store over the `luckydraw` IndexedDB database. */
export const useEventStore: EventStoreHook = createEventStore(createIdbStorage())

if (typeof window !== 'undefined') registerLifecycleFlush(useEventStore)
