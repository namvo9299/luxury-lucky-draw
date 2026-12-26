import { createEmptyState } from '@/constants'
import { createIdbStorage, type StorageAdapter } from '@/services/storage/db'
import { T0, makeParticipant } from '@/tests/fixtures'
import { createSeededRng } from '@/tests/rng'
import type { EventState } from '@/types'
import { createEventStore, PERSIST_DEBOUNCE_MS, type EventStoreHook } from './eventStore'

const created: EventStoreHook[] = []
afterEach(() => {
  for (const s of created.splice(0)) s.getState().dispose()
})

const freshDb = () => `test-store-${crypto.randomUUID()}`

function setup(dbName = freshDb(), storage: StorageAdapter = createIdbStorage(dbName)) {
  const store = createEventStore(storage, createSeededRng(42), () => T0)
  created.push(store)
  return { store, storage, dbName, s: () => store.getState() }
}

async function hydrated(dbName?: string, storage?: StorageAdapter) {
  const ctx = setup(dbName, storage)
  await ctx.s().hydrate()
  return ctx
}

/** Fresh adapter on the same database: what a page reload would read. */
async function stored(dbName: string): Promise<unknown> {
  return (await createIdbStorage(dbName).loadState()).state
}

function png(...values: number[]): File {
  return new File([new Uint8Array(values)], 'img.png', { type: 'image/png' })
}

/** Store with 10 participants and two prizes (p-allow ×3, p-excl ×2). */
async function seeded(dbName?: string) {
  const ctx = await hydrated(dbName)
  ctx.s().importParticipants(Array.from({ length: 10 }, (_, i) => makeParticipant(i + 1)))
  const a = ctx.s().addPrize({ name: 'Grand', quantity: 3, eligibility: 'allow-previous' })
  const b = ctx.s().addPrize({ name: 'Second', quantity: 2, eligibility: 'exclude-previous' })
  if (!a.ok || !b.ok) throw new Error('addPrize failed')
  return { ...ctx, allowId: a.value.prize.id, exclId: b.value.prize.id }
}

describe('eventStore hydration', () => {
  it('starts empty and loads once', async () => {
    const { s } = setup()
    expect(s().hydrated).toBe(false)
    const p1 = s().hydrate()
    expect(s().hydrate()).toBe(p1)
    await p1
    expect(s().hydrated).toBe(true)
    expect(s().data).toEqual(createEmptyState())
  })

  it('restores identical data after a "refresh"', async () => {
    const a = await seeded()
    const r = await a.s().draw(a.allowId, 2)
    expect(r.ok).toBe(true)
    a.s().updateEventInfo({ name: 'Gala 2026' })
    await a.s().flushPersist()

    const b = await hydrated(a.dbName)
    expect(b.s().data).toEqual(a.s().data)
    expect(b.s().data.winners).toHaveLength(2)
    expect(b.s().data.event.name).toBe('Gala 2026')
  })

  it('debounced writes reach storage without an explicit flush', async () => {
    const { s, dbName } = await hydrated()
    s().updatePrefs({ lang: 'vi' })
    expect(await stored(dbName)).toBeUndefined()
    await new Promise((r) => setTimeout(r, PERSIST_DEBOUNCE_MS + 50))
    expect((await stored(dbName)) as EventState).toMatchObject({ prefs: { lang: 'vi' } })
  })
})

describe('eventStore draw', () => {
  it('persists the winners before resolving', async () => {
    const { s, dbName, allowId } = await seeded()
    const r = await s().draw(allowId, 2)
    if (!r.ok) throw new Error(r.error.code)
    expect(r.records).toHaveLength(2)
    expect(r.persistError).toBeUndefined()
    expect(s().drawInFlight).toBe(false)
    const raw = (await stored(dbName)) as EventState
    expect(raw.winners.map((w) => w.id)).toEqual(r.records.map((w) => w.id))
    expect(raw.winners.every((w) => w.batchId === r.batchId)).toBe(true)
  })

  it('rejects a second draw while one is in flight; exactly one batch is recorded', async () => {
    const { s, dbName, allowId } = await seeded()
    const p1 = s().draw(allowId, 1)
    expect(s().drawInFlight).toBe(true)
    const p2 = s().draw(allowId, 1)
    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1.ok).toBe(true)
    expect(r2).toEqual({ ok: false, error: { code: 'DRAW_IN_PROGRESS' } })
    expect(new Set(s().data.winners.map((w) => w.batchId)).size).toBe(1)
    expect(((await stored(dbName)) as EventState).winners).toHaveLength(1)
    expect(s().drawInFlight).toBe(false)
  })

  it('returns engine errors and clears the flag', async () => {
    const { s, allowId } = await seeded()
    expect(await s().draw(allowId, 4)).toEqual({ ok: false, error: { code: 'EXCEEDS_REMAINING', remaining: 3 } })
    expect(await s().draw('nope', 1)).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND' } })
    expect(s().drawInFlight).toBe(false)
  })

  it('keeps the drawn result in memory and reports persistError when saving fails', async () => {
    const dbName = freshDb()
    const real = createIdbStorage(dbName)
    let failSaves = false
    const flaky: StorageAdapter = {
      ...real,
      saveState: (st, revision) =>
        failSaves ? Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' })) : real.saveState(st, revision),
    }
    const { s } = await hydrated(dbName, flaky)
    s().importParticipants([makeParticipant(1), makeParticipant(2)])
    const prize = s().addPrize({ name: 'P', quantity: 1, eligibility: 'allow-previous' })
    if (!prize.ok) throw new Error('addPrize')
    failSaves = true
    const r = await s().draw(prize.value.prize.id, 1)
    if (!r.ok) throw new Error(r.error.code)
    expect(r.persistError).toMatch(/storage is full/i)
    expect(s().data.winners).toHaveLength(1)
    expect(s().lastSaveError).toMatch(/storage is full/i)
    expect(s().drawInFlight).toBe(false)

    failSaves = false
    await s().flushPersist()
    expect(s().lastSaveError).toBeUndefined()
    expect(((await stored(dbName)) as EventState).winners).toHaveLength(1)
  })
})

describe('eventStore results commands are persisted', () => {
  it('undo', async () => {
    const { s, dbName, allowId } = await seeded()
    await s().draw(allowId, 1)
    await s().draw(allowId, 2)
    expect(s().undoLastBatch()).toEqual({ ok: true })
    await s().flushPersist()
    expect(((await stored(dbName)) as EventState).winners).toHaveLength(1)
    expect((await hydrated(dbName)).s().data).toEqual(s().data)
  })

  it('undo with nothing to undo returns the error', async () => {
    const { s } = await seeded()
    expect(s().undoLastBatch()).toEqual({ ok: false, error: { code: 'NOTHING_TO_UNDO' } })
  })

  it('resetPrize and resetAllResults', async () => {
    const { s, dbName, allowId, exclId } = await seeded()
    await s().draw(allowId, 2)
    await s().draw(exclId, 2)
    expect(s().resetPrize(allowId)).toEqual({ ok: true })
    await s().flushPersist()
    let raw = (await stored(dbName)) as EventState
    expect(raw.winners.map((w) => w.prizeId)).toEqual([exclId, exclId])

    s().resetAllResults()
    await s().flushPersist()
    raw = (await stored(dbName)) as EventState
    expect(raw.winners).toEqual([])
    expect(raw.nextSequence).toBe(1)
  })

  it('newEvent with and without participants', async () => {
    const { s, dbName, allowId } = await seeded()
    await s().draw(allowId, 1)
    await s().newEvent({ keepParticipants: true })
    let raw = (await stored(dbName)) as EventState
    expect(raw.participants).toHaveLength(10)
    expect(raw.prizes).toEqual([])
    expect(raw.winners).toEqual([])

    await s().newEvent({ keepParticipants: false })
    raw = (await stored(dbName)) as EventState
    expect(raw.participants).toEqual([])
    expect(raw.audit.map((a) => a.action)).toEqual(['new-event'])
  })
})

describe('eventStore participants and prizes', () => {
  it('importParticipants returns counts', async () => {
    const { s } = await hydrated()
    expect(s().importParticipants([makeParticipant(1), makeParticipant(2), makeParticipant(1)])).toEqual({ added: 2, skipped: 1 })
    expect(s().data.participants).toHaveLength(2)
  })

  it('wraps commands and returns their errors', async () => {
    const { s, allowId } = await seeded()
    expect(s().updatePrize(allowId, { quantity: 0 })).toEqual({ ok: false, error: { code: 'INVALID_QUANTITY' } })
    expect(s().updateParticipant('nope', { fullName: 'x' })).toEqual({
      ok: false,
      error: { code: 'PARTICIPANT_NOT_FOUND', participantId: 'nope' },
    })
    expect(s().setCurrentPrize(allowId)).toEqual({ ok: true })
    expect(s().data.currentPrizeId).toBe(allowId)
    expect(s().setPrizeEnabled(allowId, false)).toEqual({ ok: true })
    expect(s().data.prizes.find((p) => p.id === allowId)?.enabled).toBe(false)
    const ids = s().data.prizes.map((p) => p.id).reverse()
    expect(s().reorderPrizes(ids)).toEqual({ ok: true })
    expect(s().removeParticipant(s().data.participants[0]!.id)).toEqual({ ok: true })
    expect(s().data.participants).toHaveLength(9)
  })
})

describe('eventStore images', () => {
  it('stores a prize image, replaces it (deleting the old one) and deletes it with the prize', async () => {
    const { s, storage, allowId } = await seeded()
    expect(await s().setPrizeImage(allowId, png(1, 2, 3))).toEqual({ ok: true })
    const first = s().data.prizes.find((p) => p.id === allowId)?.imageId
    expect(first).toBeDefined()
    expect(await storage.listImageIds()).toEqual([first])

    expect(await s().setPrizeImage(allowId, png(4, 5))).toEqual({ ok: true })
    const second = s().data.prizes.find((p) => p.id === allowId)?.imageId
    expect(second).not.toBe(first)
    expect(await storage.listImageIds()).toEqual([second])
    const blob = await s().getImage(second!)
    expect(Array.from(new Uint8Array(await blob!.arrayBuffer()))).toEqual([4, 5])

    expect(await s().removePrize(allowId)).toEqual({ ok: true })
    expect(await storage.listImageIds()).toEqual([])
  })

  it('rejects invalid image files without touching state', async () => {
    const { s, allowId } = await seeded()
    const before = s().data
    const r = await s().setPrizeImage(allowId, new File(['x'], 'a.txt', { type: 'text/plain' }))
    expect(r).toEqual({ ok: false, error: { code: 'UNSUPPORTED_TYPE', mime: 'text/plain' } })
    expect(await s().setPrizeImage('nope', png(1))).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId: 'nope' } })
    expect(s().data).toBe(before)
  })

  it('sets and clears the event logo', async () => {
    const { s, storage } = await hydrated()
    expect(await s().setEventLogo(png(9))).toEqual({ ok: true })
    const logo = s().data.event.logoImageId
    expect(await storage.listImageIds()).toEqual([logo])
    expect(await s().setEventLogo(null)).toEqual({ ok: true })
    expect(s().data.event.logoImageId).toBeUndefined()
    expect(await storage.listImageIds()).toEqual([])
  })

  it('stores, replaces and removes the background and the music', async () => {
    const { s, storage } = await hydrated()
    expect(await s().setEventBackground(png(1))).toEqual({ ok: true })
    const first = s().data.event.backgroundImageId
    expect(await s().setEventBackground(png(2))).toEqual({ ok: true })
    const background = s().data.event.backgroundImageId
    expect(background).not.toBe(first)
    const song = new File([new Uint8Array([7])], 'song.mp3', { type: 'audio/mpeg' })
    expect(await s().setEventMusic(song, song.name)).toEqual({ ok: true })
    const { musicId, musicName } = s().data.event
    expect(musicName).toBe('song.mp3')
    expect((await storage.listImageIds()).sort()).toEqual([background, musicId].sort())
    expect((await storage.getImage(musicId!))?.type).toBe('audio/mpeg')

    await s().setEventBackground(null)
    await s().setEventMusic(null)
    expect(s().data.event).not.toHaveProperty('backgroundImageId')
    expect(s().data.event).not.toHaveProperty('musicId')
    expect(s().data.event).not.toHaveProperty('musicName')
    expect(await storage.listImageIds()).toEqual([])
  })

  it('newEvent deletes images no longer referenced', async () => {
    const { s, storage, allowId } = await seeded()
    await s().setEventLogo(png(1))
    await s().setPrizeImage(allowId, png(2))
    expect(await storage.listImageIds()).toHaveLength(2)
    await s().newEvent({ keepParticipants: true })
    expect(await storage.listImageIds()).toEqual([])
  })
})

describe('eventStore backup', () => {
  it('exports and imports a backup including image bytes and ids', async () => {
    const a = await seeded()
    await a.s().setPrizeImage(a.allowId, png(10, 20, 30, 255))
    await a.s().draw(a.allowId, 2)
    const imageId = a.s().data.prizes.find((p) => p.id === a.allowId)!.imageId!
    const backup = await a.s().exportBackup()

    const b = await hydrated()
    b.s().importParticipants([makeParticipant(99)])
    await b.s().setEventLogo(png(1))
    const r = await b.s().importBackup(new File([await backup.text()], 'backup.json', { type: 'application/json' }))
    if (!r.ok) throw new Error(r.error)

    const { audit: auditB, ...restB } = b.s().data
    const { audit: auditA, ...restA } = a.s().data
    expect(restB).toEqual(restA)
    expect(auditB.slice(0, -1)).toEqual(auditA)
    expect(auditB.at(-1)?.action).toBe('import-backup')
    expect(await b.storage.listImageIds()).toEqual([imageId])
    const blob = await b.storage.getImage(imageId)
    expect(Array.from(new Uint8Array(await blob!.arrayBuffer()))).toEqual([10, 20, 30, 255])
    expect((await stored(b.dbName)) as EventState).toEqual(b.s().data)
  })

  it('rejects an invalid backup and keeps current data', async () => {
    const { s } = await seeded()
    const before = s().data
    const r = await s().importBackup(new File(['{"format":"nope"}'], 'x.json'))
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/not a Lucky Draw backup/) })
    expect(s().data).toBe(before)
  })

  it('resetApplication clears storage and state', async () => {
    const { s, storage, dbName, allowId } = await seeded()
    await s().setPrizeImage(allowId, png(1))
    await s().draw(allowId, 1)
    await s().resetApplication()
    expect(s().data).toEqual(createEmptyState())
    expect(await storage.listImageIds()).toEqual([])
    expect(await stored(dbName)).toBeUndefined()
  })
})

describe('eventStore recovery', () => {
  it('reports corrupt stored data and never overwrites it until resolved', async () => {
    const dbName = freshDb()
    const corrupt = { schemaVersion: 1, prizes: [{ id: 'x' }] }
    await createIdbStorage(dbName).saveState(corrupt, 0)

    const { s } = await hydrated(dbName)
    expect(s().recoveryError).toMatch(/prizes\[0\]/)
    expect(s().corruptRaw).toEqual(corrupt)
    expect(s().data).toEqual(createEmptyState())

    s().updatePrefs({ lang: 'vi' })
    await expect(s().flushPersist()).rejects.toThrow(/paused/)
    await new Promise((r) => setTimeout(r, PERSIST_DEBOUNCE_MS + 50))
    expect(await stored(dbName)).toEqual(corrupt)

    await s().resetApplication()
    expect(s().recoveryError).toBeUndefined()
    s().updatePrefs({ lang: 'vi' })
    await s().flushPersist()
    expect((await stored(dbName)) as EventState).toMatchObject({ prefs: { lang: 'vi' } })
  })
})

describe('eventStore save serialization', () => {
  it('never runs two saves at once and ends with the final in-memory state', async () => {
    const dbName = freshDb()
    const real = createIdbStorage(dbName)
    let running = 0
    let maxRunning = 0
    let saves = 0
    const tracking: StorageAdapter = {
      ...real,
      saveState: async (st, revision) => {
        running++
        saves++
        maxRunning = Math.max(maxRunning, running)
        try {
          await new Promise((r) => setTimeout(r, 5))
          return await real.saveState(st, revision)
        } finally {
          running--
        }
      },
    }
    const { s } = await hydrated(dbName, tracking)
    const flushes: Promise<void>[] = []
    for (let i = 0; i < 40; i++) {
      s().updateEventInfo({ name: `Name ${i}` })
      s().updatePrefs({ volume: i / 40 })
      if (i % 5 === 0) flushes.push(s().flushPersist())
    }
    await Promise.all(flushes)
    await s().flushPersist()
    expect(maxRunning).toBe(1)
    expect(saves).toBeLessThan(10)
    expect(await stored(dbName)).toEqual(s().data)
    expect(s().data.event.name).toBe('Name 39')
  })
})
