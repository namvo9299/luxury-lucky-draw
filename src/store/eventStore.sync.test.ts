// Two windows on one database (SPEC §7): stale saves, simultaneous draws, live sync.
import { createEmptyState } from '@/constants'
import { createIdbStorage, openDb, type StorageAdapter } from '@/services/storage/db'
import type { SyncChannel } from '@/services/storage/sync'
import { T0, makePrize, makeState } from '@/tests/fixtures'
import { createSeededRng } from '@/tests/rng'
import type { EventState } from '@/types'
import { createEventStore, PERSIST_DEBOUNCE_MS, registerLifecycle, type EventStoreHook } from './eventStore'

const created: EventStoreHook[] = []
afterEach(() => {
  for (const s of created.splice(0)) s.getState().dispose()
})

const freshDb = () => `test-sync-${crypto.randomUUID()}`
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** In-memory stand-in for BroadcastChannel: delivers to every other channel of the hub. */
function createHub() {
  const listeners = new Map<symbol, (revision: number) => void>()
  let posts = 0
  return {
    posts: () => posts,
    connect(): SyncChannel {
      const self = Symbol()
      return {
        post(revision) {
          posts++
          for (const [key, listener] of listeners) if (key !== self) setTimeout(() => listener(revision), 0)
        },
        listen: (listener) => void listeners.set(self, listener),
        close: () => void listeners.delete(self),
      }
    },
  }
}

let seed = 1
async function openWindow(dbName: string, opts: { channel?: SyncChannel; wrap?: (real: StorageAdapter) => StorageAdapter } = {}) {
  const real = createIdbStorage(dbName)
  const storage = opts.wrap?.(real) ?? real
  const saveState = vi.spyOn(storage, 'saveState')
  const store = createEventStore(storage, createSeededRng(seed++), () => T0, opts.channel)
  created.push(store)
  await store.getState().hydrate()
  return { store, storage, saveState, s: () => store.getState() }
}

/** Calls `hook` once, between the planning of the first save and its transaction. */
function duringFirstSave(hook: () => void) {
  let done = false
  return (real: StorageAdapter): StorageAdapter => ({
    ...real,
    saveState: (state, revision) => {
      if (!done) {
        done = true
        hook()
      }
      return real.saveState(state, revision)
    },
  })
}

/** Database holding 10 participants, Grand ×1 and Second ×3 (exclude previous); returns its name. */
async function seededDb(patch: Partial<EventState> = {}): Promise<string> {
  const dbName = freshDb()
  const state = makeState(10, [makePrize('grand', 1, 'allow-previous'), makePrize('second', 3, 'exclude-previous')])
  await createIdbStorage(dbName).saveState({ ...state, currentPrizeId: 'grand', ...patch }, 0)
  return dbName
}

async function storedState(dbName: string): Promise<EventState> {
  return (await createIdbStorage(dbName).loadState()).state as EventState
}

function png(...values: number[]): File {
  return new File([new Uint8Array(values)], 'img.png', { type: 'image/png' })
}

describe('stale window without a sync channel', () => {
  it('cannot erase a confirmed winner by saving its old state', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    const r = await a.s().draw('grand', 1)
    if (!r.ok) throw new Error(r.error.code)

    b.s().updatePrefs({ lang: 'vi' })
    await expect(b.s().flushPersist()).rejects.toMatchObject({ kind: 'conflict' })

    const stored = await storedState(dbName)
    expect(stored.winners).toEqual(r.records)
    expect(stored.prefs.lang).toBe('en')
    // The stored state is adopted, the local change is gone and reported once.
    expect(b.s().data).toEqual(a.s().data)
    expect(b.s().conflictCount).toBe(1)
    expect(b.s().lastSaveError).toBeUndefined()

    // Repeating the change works now and keeps the winner.
    b.s().updatePrefs({ lang: 'vi' })
    await b.s().flushPersist()
    expect(await storedState(dbName)).toMatchObject({ prefs: { lang: 'vi' }, winners: r.records })
    expect(b.s().conflictCount).toBe(1)
  })

  it('debounced saves conflict the same way', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    await a.s().draw('grand', 1)
    b.s().updatePrefs({ volume: 0.1 })
    await vi.waitFor(() => expect(b.s().conflictCount).toBe(1))
    expect(b.s().data.winners).toHaveLength(1)
    expect((await storedState(dbName)).winners).toHaveLength(1)
  })

  it('rejects a flush queued behind the save that conflicted', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    await a.s().draw('grand', 1)
    b.s().updatePrefs({ volume: 0.1 })
    const first = b.s().flushPersist()
    b.s().updatePrefs({ volume: 0.2 })
    const second = b.s().flushPersist()
    const results = await Promise.allSettled([first, second])
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    expect(b.s().data).toEqual(await storedState(dbName))
  })

  it('a database from before revisions is protected too', async () => {
    const dbName = freshDb()
    const legacy = makeState(5, [makePrize('grand', 1, 'allow-previous')])
    const db = await openDb(dbName)
    await db.put('kv', legacy, 'state')
    db.close()

    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    expect(a.s().data).toEqual(legacy)
    expect((await a.s().draw('grand', 1)).ok).toBe(true)
    b.s().updatePrefs({ lang: 'vi' })
    await expect(b.s().flushPersist()).rejects.toMatchObject({ kind: 'conflict' })
    expect((await storedState(dbName)).winners).toHaveLength(1)
  })

  it('picks up changes when shown or focused again', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    const unregister = registerLifecycle(b.store)
    try {
      await a.s().draw('grand', 1)
      window.dispatchEvent(new Event('focus'))
      await vi.waitFor(() => expect(b.s().data.winners).toHaveLength(1))
      await a.s().draw('second', 1)
      document.dispatchEvent(new Event('visibilitychange')) // jsdom: always visible
      await vi.waitFor(() => expect(b.s().data.winners).toHaveLength(2))
      expect(b.s().conflictCount).toBe(0)
      expect(b.saveState).not.toHaveBeenCalled()
    } finally {
      unregister()
    }
  })
})

describe('draws in two windows', () => {
  it('simultaneous draws of a quantity-1 prize record exactly one winner', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    const seen: number[] = []
    for (const w of [a, b]) w.store.subscribe((s) => seen.push(s.data.winners.length))
    const results = await Promise.all([a.s().draw('grand', 1), b.s().draw('grand', 1)])

    const won = results.filter((r) => r.ok)
    expect(won).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    const stored = await storedState(dbName)
    expect(stored.winners).toEqual(won[0]!.records)
    expect(a.s().data).toEqual(stored)
    expect(b.s().data).toEqual(stored)
    expect(Math.max(...seen)).toBe(1)
    for (const w of [a, b]) {
      expect(w.s().drawInFlight).toBe(false)
      expect(w.s().conflictCount).toBe(0) // the draw itself reports STATE_CHANGED
    }
  })

  it('repeated simultaneous draws never exceed the quantity or repeat an excluded winner', async () => {
    const dbName = await seededDb()
    const hub = createHub()
    const windows = await Promise.all([1, 2, 3].map(() => openWindow(dbName, { channel: hub.connect() })))
    for (let round = 0; round < 10; round++) {
      await Promise.all(windows.map((w) => w.s().draw(round % 2 === 0 ? 'second' : 'grand', 1)))
    }
    const { winners, nextSequence } = await storedState(dbName)
    expect(winners.filter((w) => w.prizeId === 'second')).toHaveLength(3)
    expect(new Set(winners.filter((w) => w.prizeId === 'second').map((w) => w.participantId)).size).toBe(3)
    expect(winners.filter((w) => w.prizeId === 'grand')).toHaveLength(1)
    expect(winners.map((w) => w.sequence)).toEqual(winners.map((_, i) => i + 1))
    expect(nextSequence).toBe(winners.length + 1)
  })

  it('a conflicting draw never enters the in-memory data', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    let drawnElsewhere = false
    // B passes the check before drawing, then A's draw commits right before B's save.
    const b = await openWindow(dbName, {
      wrap: (real) => ({
        ...real,
        saveState: async (state, revision) => {
          if (!drawnElsewhere) {
            drawnElsewhere = true
            expect((await a.s().draw('grand', 1)).ok).toBe(true)
          }
          return real.saveState(state, revision)
        },
      }),
    })
    const batches = new Set<string>()
    b.store.subscribe((s) => s.data.winners.forEach((w) => batches.add(w.batchId)))
    expect(await b.s().draw('grand', 1)).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect([...batches]).toEqual([a.s().data.winners[0]!.batchId])
    expect(b.s().data).toEqual(await storedState(dbName))
  })

  it('refuses a draw from a state that changed elsewhere, then draws from the adopted one', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    a.s().setPrizeEnabled('second', false)
    await a.s().flushPersist()
    expect(await b.s().draw('second', 1)).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect(await b.s().draw('second', 1)).toEqual({ ok: false, error: { code: 'PRIZE_DISABLED' } })
    expect((await b.s().draw('grand', 1)).ok).toBe(true)
  })

  it('refuses a draw from outdated data even when storage then fails to load and save', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    let failing = false
    const broken = () => Promise.reject(new Error('io'))
    const b = await openWindow(dbName, {
      wrap: (real) => ({
        ...real,
        loadState: () => (failing ? broken() : real.loadState()),
        saveState: (state, revision) => (failing ? broken() : real.saveState(state, revision)),
      }),
    })
    expect((await a.s().draw('grand', 1)).ok).toBe(true)
    failing = true
    expect(await b.s().draw('grand', 1)).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect(b.s().data.winners).toEqual([])
    expect(b.s().lastSaveError).toMatch(/io/)
    expect(b.s().drawInFlight).toBe(false)

    // Once storage works again the window catches up.
    failing = false
    await b.s().syncFromStorage()
    expect(b.s().data).toEqual(await storedState(dbName))
    expect(b.s().lastSaveError).toBeUndefined()
  })

  it('keeps edits made in the same window while the result is being saved', async () => {
    const dbName = await seededDb()
    const edit = () => {
      expect(a.s().data.winners).toEqual([])
      a.s().updatePrefs({ soundOn: false })
    }
    const a = await openWindow(dbName, { wrap: duringFirstSave(() => edit()) })
    const r = await a.s().draw('grand', 1)
    if (!r.ok) throw new Error(r.error.code)
    await a.s().flushPersist()
    expect(a.s().data).toMatchObject({ prefs: { soundOn: false }, winners: r.records, nextSequence: 2 })
    expect(a.s().data.audit.at(-1)?.action).toBe('draw')
    expect(await storedState(dbName)).toEqual(a.s().data)
    expect(a.s().conflictCount).toBe(0)
  })

  it('drops an edit that leaves no room for the batch being saved', async () => {
    const dbName = await seededDb()
    let removing: Promise<unknown> | undefined
    const edit = () => {
      removing = a.s().removePrize('grand')
    }
    const a = await openWindow(dbName, { wrap: duringFirstSave(() => edit()) })
    expect((await a.s().draw('grand', 1)).ok).toBe(true)
    expect(await removing).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect(a.s().data.prizes.map((p) => p.id)).toEqual(['grand', 'second'])
    expect(a.s().data.winners).toHaveLength(1)
    expect(a.s().conflictCount).toBe(1)
  })

  it('still saves pending edits when the draw itself is impossible', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    a.s().updatePrefs({ lang: 'vi' })
    expect((await a.s().draw('grand', 5)).ok).toBe(false)
    await wait(PERSIST_DEBOUNCE_MS + 50)
    expect((await storedState(dbName)).prefs.lang).toBe('vi')
  })

  it('a quota failure keeps the result in memory and writes nothing', async () => {
    const dbName = await seededDb()
    const full = () => Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' }))
    const a = await openWindow(dbName, { wrap: (real) => ({ ...real, saveState: full }) })
    const r = await a.s().draw('grand', 1)
    if (!r.ok) throw new Error(r.error.code)
    expect(r.persistError).toMatch(/storage is full/i)
    expect(a.s().data.winners).toEqual(r.records)
    expect(a.s().lastSaveError).toMatch(/storage is full/i)
    expect((await storedState(dbName)).winners).toEqual([])
    expect(a.s().conflictCount).toBe(0)
  })
})

describe('live sync', () => {
  it('adopts changes of another window without writing back or answering', async () => {
    const dbName = await seededDb()
    const hub = createHub()
    const a = await openWindow(dbName, { channel: hub.connect() })
    const b = await openWindow(dbName, { channel: hub.connect() })
    await a.s().draw('grand', 1)
    await vi.waitFor(() => expect(b.s().data.winners).toHaveLength(1))
    expect(b.s().data).toEqual(a.s().data)
    expect(b.s().adoptedData).toBe(b.s().data)
    await wait(PERSIST_DEBOUNCE_MS + 50)
    expect(b.saveState).not.toHaveBeenCalled()
    expect(hub.posts()).toBe(1)
    expect(b.s().conflictCount).toBe(0)

    // B is up to date: its next change saves at once and reaches A.
    b.s().updatePrefs({ lang: 'vi' })
    await b.s().flushPersist()
    await vi.waitFor(() => expect(a.s().data.prefs.lang).toBe('vi'))
    expect(a.s().data.winners).toHaveLength(1)
  })

  it('a remote change wins over an unsaved local one, which is reported', async () => {
    const dbName = await seededDb()
    const hub = createHub()
    const a = await openWindow(dbName, { channel: hub.connect() })
    const b = await openWindow(dbName, { channel: hub.connect() })
    await a.s().draw('grand', 1)
    b.s().updatePrefs({ lang: 'vi' })
    await vi.waitFor(() => expect(b.s().data.winners).toHaveLength(1))
    expect(b.s().data.prefs.lang).toBe('en')
    expect(b.s().conflictCount).toBe(1)
    await wait(PERSIST_DEBOUNCE_MS + 50)
    expect(b.saveState).not.toHaveBeenCalled()
  })

  it('does not touch a draw in flight', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const drawing = a.s().draw('grand', 1)
    const syncing = a.s().syncFromStorage()
    expect(a.s().drawInFlight).toBe(true)
    expect((await drawing).ok).toBe(true)
    await syncing
    expect(a.s().data.winners).toHaveLength(1)
    expect(a.s().conflictCount).toBe(0)
  })

  it('a message during hydration is not lost', async () => {
    const dbName = await seededDb()
    const hub = createHub()
    const a = await openWindow(dbName, { channel: hub.connect() })
    const real = createIdbStorage(dbName)
    const slow: StorageAdapter = {
      ...real,
      loadState: async () => {
        const loaded = await real.loadState()
        await wait(30)
        return loaded
      },
    }
    const store = createEventStore(slow, createSeededRng(9), () => T0, hub.connect())
    created.push(store)
    const hydrating = store.getState().hydrate()
    await wait(10)
    await a.s().draw('grand', 1)
    await hydrating
    await vi.waitFor(() => expect(store.getState().data.winners).toHaveLength(1))
  })

  it('leaves the recovery state when another window repaired the data', async () => {
    const dbName = freshDb()
    await createIdbStorage(dbName).saveState({ schemaVersion: 1, prizes: [{ id: 'x' }] }, 0)
    const hub = createHub()
    const a = await openWindow(dbName, { channel: hub.connect() })
    const b = await openWindow(dbName, { channel: hub.connect() })
    expect(b.s().recoveryError).toBeDefined()
    await a.s().resetApplication()
    await vi.waitFor(() => expect(b.s().recoveryError).toBeUndefined())
    expect(b.s().data).toEqual(createEmptyState())
    expect(b.s().conflictCount).toBe(0)
  })
})

describe('whole replacements while another window is stale', () => {
  it('a reset is not undone by a stale window', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    await a.s().resetApplication()
    b.s().updatePrefs({ lang: 'vi' })
    await expect(b.s().flushPersist()).rejects.toMatchObject({ kind: 'conflict' })
    expect(b.s().data).toEqual(createEmptyState())
    expect(await storedState(dbName)).toBeUndefined()
  })

  it('a stale window may reset and import a backup; the other one then conflicts', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    const backup = await b.s().exportBackup()
    await a.s().draw('grand', 1)

    const imported = await b.s().importBackup(new File([await backup.text()], 'backup.json'))
    if (!imported.ok) throw new Error(imported.error)
    expect(await storedState(dbName)).toEqual(b.s().data)
    expect(b.s().data.winners).toEqual([])
    a.s().updatePrefs({ lang: 'vi' })
    await expect(a.s().flushPersist()).rejects.toMatchObject({ kind: 'conflict' })
    expect(a.s().data).toEqual(b.s().data)

    await a.s().draw('grand', 1)
    await b.s().resetApplication()
    expect(await storedState(dbName)).toBeUndefined()
    expect(await a.s().draw('grand', 1)).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect(a.s().data).toEqual(createEmptyState())
  })

  it('a new event from a stale window fails instead of erasing winners', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    await a.s().draw('grand', 1)
    expect(await b.s().newEvent({ keepParticipants: true })).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect((await storedState(dbName)).winners).toHaveLength(1)
    expect(await b.s().newEvent({ keepParticipants: true })).toEqual({ ok: true })
    expect((await storedState(dbName)).winners).toEqual([])
  })
})

describe('images in two windows', () => {
  it('a stale window never deletes an image the stored state uses', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    expect(await a.s().setPrizeImage('grand', png(1, 2))).toEqual({ ok: true })
    const imageId = a.s().data.prizes[0]!.imageId!

    // B knows nothing of the image and clears, removes and replaces.
    expect((await b.s().newEvent({ keepParticipants: false })).ok).toBe(false)
    expect(await b.storage.listImageIds()).toEqual([imageId])
    expect(b.s().data.prizes[0]!.imageId).toBe(imageId)
  })

  it('a dropped image change removes only the image it had stored', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const b = await openWindow(dbName)
    await a.s().setEventLogo(png(1))
    const logo = a.s().data.event.logoImageId
    expect(await b.s().setEventLogo(png(2))).toEqual({ ok: false, error: { code: 'STATE_CHANGED' } })
    expect(b.s().data.event.logoImageId).toBe(logo)
    expect(await b.storage.listImageIds()).toEqual([logo])
  })

  it('the cleanup of a new event spares a fresh upload another window has not saved yet', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const uploading = await createIdbStorage(dbName).putImage(png(7))
    await a.s().setEventLogo(png(1))
    await a.s().newEvent({ keepParticipants: true })
    expect(await a.storage.listImageIds()).toEqual([uploading])
  })

  it('the cleanup of a new event removes old orphans', async () => {
    const dbName = await seededDb()
    const a = await openWindow(dbName)
    const db = await openDb(dbName)
    await db.put('images', { id: 'img:old', data: new ArrayBuffer(1), mime: 'image/png', createdAt: '2020-01-01T00:00:00.000Z' })
    db.close()
    await a.s().newEvent({ keepParticipants: true })
    expect(await a.storage.listImageIds()).toEqual([])
  })
})
