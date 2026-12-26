import { CURRENT_SCHEMA_VERSION, createEmptyState } from '@/constants'
import { makePrize, makeState } from '@/tests/fixtures'
import { BACKUP_FORMAT, exportBackup, parseBackup, referencedImageIds, restoreBackup } from './backup'
import { createIdbStorage, StorageError, toStorageError } from './db'
import { MAX_IMAGE_BYTES, downscaleImage, validateImageFile } from './images'
import { loadInitialState } from './repository'

const freshDb = () => `test-storage-${crypto.randomUUID()}`

function bytes(...values: number[]): Uint8Array<ArrayBuffer> {
  return new Uint8Array(values)
}

async function blobBytes(b: Blob | undefined): Promise<number[]> {
  if (!b) throw new Error('missing blob')
  return Array.from(new Uint8Array(await b.arrayBuffer()))
}

describe('createIdbStorage', () => {
  it('returns undefined before anything is saved, then the saved state', async () => {
    const storage = createIdbStorage(freshDb())
    expect(await storage.loadState()).toEqual({ state: undefined, revision: 0 })
    const state = makeState(3)
    expect(await storage.saveState(state, 0)).toBe(1)
    expect(await storage.loadState()).toEqual({ state, revision: 1 })
    expect(await storage.loadRevision()).toBe(1)
  })

  it('stores images as bytes and returns Blobs with the same content and type', async () => {
    const storage = createIdbStorage(freshDb())
    const id = await storage.putImage(new Blob([bytes(1, 2, 3, 250)], { type: 'image/png' }))
    expect(id).toMatch(/^img:/)
    const got = await storage.getImage(id)
    expect(got?.type).toBe('image/png')
    expect(await blobBytes(got)).toEqual([1, 2, 3, 250])
    const other = await storage.putImage(new Blob([bytes(9)], { type: 'image/gif' }))
    expect((await storage.listImageIds()).sort()).toEqual([id, other].sort())
    expect(await storage.deleteImages([id], 0)).toBe(true)
    expect(await storage.getImage(id)).toBeUndefined()
    expect(await storage.listImageIds()).toEqual([other])
    expect(await storage.listImageIds('2000-01-01T00:00:00.000Z')).toEqual([])
    expect(await storage.listImageIds('9999-01-01T00:00:00.000Z')).toEqual([other])
  })

  it('refuses a save from a stale revision without writing anything', async () => {
    const storage = createIdbStorage(freshDb())
    const newer = makeState(2)
    await storage.saveState(makeState(1), 0)
    await storage.saveState(newer, 1)
    await expect(storage.saveState(makeState(3), 1)).rejects.toMatchObject({ name: 'StorageError', kind: 'conflict' })
    expect(await storage.loadState()).toEqual({ state: newer, revision: 2 })
  })

  it('lets exactly one of two simultaneous saves from the same revision through', async () => {
    const dbName = freshDb()
    const results = await Promise.allSettled([1, 2].map((n) => createIdbStorage(dbName).saveState(makeState(n), 0)))
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await createIdbStorage(dbName).loadRevision()).toBe(1)
  })

  it('deletes images only from the current revision', async () => {
    const storage = createIdbStorage(freshDb())
    const id = await storage.putImage(new Blob([bytes(1)], { type: 'image/png' }))
    await storage.saveState(makeState(1), 0)
    expect(await storage.deleteImages([id], 0)).toBe(false)
    expect(await storage.listImageIds()).toEqual([id])
  })

  it('clearAll removes the state and every image but advances the revision', async () => {
    const storage = createIdbStorage(freshDb())
    await storage.saveState(makeState(1), 0)
    await storage.putImage(new Blob([bytes(1)], { type: 'image/png' }))
    expect(await storage.clearAll()).toBe(2)
    expect(await storage.loadState()).toEqual({ state: undefined, revision: 2 })
    expect(await storage.listImageIds()).toEqual([])
  })

  it('maps quota and unknown errors to StorageError with readable messages', () => {
    const quota = toStorageError(Object.assign(new Error('full'), { name: 'QuotaExceededError' }))
    expect(quota).toBeInstanceOf(StorageError)
    expect(quota.kind).toBe('quota')
    expect(quota.message).toMatch(/storage is full/i)
    const other = toStorageError(new Error('boom'))
    expect(other.kind).toBe('unknown')
    expect(other.message).toMatch(/boom/)
    expect(toStorageError(quota)).toBe(quota)
  })
})

describe('loadInitialState', () => {
  it('returns an empty state when nothing is stored', async () => {
    const r = await loadInitialState(createIdbStorage(freshDb()))
    expect(r).toEqual({ state: createEmptyState(), revision: 0 })
  })

  it('migrates stored state', async () => {
    const storage = createIdbStorage(freshDb())
    const state = makeState(2, [makePrize('p1', 1, 'allow-previous')])
    await storage.saveState(state, 0)
    const r = await loadInitialState(storage)
    expect(r.recoveryError).toBeUndefined()
    expect(r.state).toEqual(state)
    expect(r.revision).toBe(1)
  })

  it('reports unreadable data without overwriting it', async () => {
    const storage = createIdbStorage(freshDb())
    const corrupt = { schemaVersion: 1, participants: 'not-an-array' }
    await storage.saveState(corrupt, 0)
    const r = await loadInitialState(storage)
    expect(r.state).toEqual(createEmptyState())
    expect(r.recoveryError).toMatch(/participants/)
    expect(r.corruptRaw).toEqual(corrupt)
    expect((await storage.loadState()).state).toEqual(corrupt)
  })

  it('reports data from a future schema version', async () => {
    const storage = createIdbStorage(freshDb())
    await storage.saveState({ ...createEmptyState(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 }, 0)
    const r = await loadInitialState(storage)
    expect(r.recoveryError).toMatch(/update the app/)
  })
})

describe('backup', () => {
  function stateWithImages() {
    const s = makeState(2, [makePrize('p1', 1, 'allow-previous', { imageId: 'img:prize' }), makePrize('p2', 1, 'allow-previous')])
    return { ...s, event: { ...s.event, logoImageId: 'img:logo', backgroundImageId: 'img:bg', musicId: 'img:music' } }
  }

  it('lists referenced image ids', () => {
    expect(referencedImageIds(stateWithImages()).sort()).toEqual(['img:bg', 'img:logo', 'img:music', 'img:prize'])
  })

  it('round-trips state and referenced images (bytes and ids), skipping unreferenced images', async () => {
    const source = createIdbStorage(freshDb())
    const state = stateWithImages()
    await source.replaceAll(state, [
      { id: 'img:logo', blob: new Blob([bytes(0, 1, 2, 255)], { type: 'image/png' }) },
      { id: 'img:prize', blob: new Blob([bytes(7, 8)], { type: 'image/webp' }) },
      { id: 'img:orphan', blob: new Blob([bytes(5)], { type: 'image/png' }) },
    ])

    const blob = await exportBackup(state, source, '2026-01-02T00:00:00.000Z')
    const text = await blob.text()
    const json = JSON.parse(text) as Record<string, unknown>
    expect(json.format).toBe(BACKUP_FORMAT)
    expect(json.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(json.exportedAt).toBe('2026-01-02T00:00:00.000Z')
    expect(Object.keys(json.images as object).sort()).toEqual(['img:logo', 'img:prize'])

    const parsed = await parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    expect(parsed.value.state).toEqual(state)

    const target = createIdbStorage(freshDb())
    await target.putImage(new Blob([bytes(1)], { type: 'image/png' }))
    await target.saveState(makeState(1), 0)
    expect(await restoreBackup(target, parsed.value)).toBe(2)
    expect(await target.loadState()).toEqual({ state, revision: 2 })
    expect((await target.listImageIds()).sort()).toEqual(['img:logo', 'img:prize'])
    const logo = await target.getImage('img:logo')
    expect(logo?.type).toBe('image/png')
    expect(await blobBytes(logo)).toEqual([0, 1, 2, 255])
    expect(await blobBytes(await target.getImage('img:prize'))).toEqual([7, 8])
  })

  it('rejects invalid backups with a message', async () => {
    const notJson = await parseBackup('{oops')
    expect(notJson).toEqual({ ok: false, error: expect.stringMatching(/not JSON/) })
    const wrongFormat = await parseBackup(JSON.stringify({ format: 'other', schemaVersion: 1, state: {} }))
    expect(wrongFormat).toEqual({ ok: false, error: expect.stringMatching(/not a Lucky Draw backup/) })
    const badState = await parseBackup(JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1, state: { schemaVersion: 1, prizes: 3 } }))
    expect(badState).toEqual({ ok: false, error: expect.stringMatching(/could not be read/) })
    const badImage = await parseBackup(
      JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1, state: createEmptyState(), images: { x: { mime: 'image/png' } } }),
    )
    expect(badImage).toEqual({ ok: false, error: expect.stringMatching(/invalid image/) })
  })

  it('rejects a backup from a future schema version', async () => {
    const future = await parseBackup(
      JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: CURRENT_SCHEMA_VERSION + 1, state: createEmptyState(), images: {} }),
    )
    expect(future).toEqual({ ok: false, error: expect.stringMatching(/newer version/) })
    const futureState = await parseBackup(
      JSON.stringify({
        format: BACKUP_FORMAT,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        state: { ...createEmptyState(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 },
      }),
    )
    expect(futureState.ok).toBe(false)
  })
})

describe('images', () => {
  it('accepts supported types up to 5 MB', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']) {
      expect(validateImageFile(new Blob([bytes(1)], { type })).ok).toBe(true)
    }
  })

  it('rejects other types and files over 5 MB', () => {
    expect(validateImageFile(new Blob(['x'], { type: 'application/pdf' }))).toEqual({
      ok: false,
      error: { code: 'UNSUPPORTED_TYPE', mime: 'application/pdf' },
    })
    const big = new Blob([new Uint8Array(MAX_IMAGE_BYTES + 1)], { type: 'image/png' })
    expect(validateImageFile(big)).toEqual({ ok: false, error: { code: 'TOO_LARGE', size: MAX_IMAGE_BYTES + 1, max: MAX_IMAGE_BYTES } })
  })

  it('returns the original file when createImageBitmap is unavailable (jsdom)', async () => {
    const file = new Blob([bytes(1, 2)], { type: 'image/png' })
    expect(await downscaleImage(file)).toBe(file)
  })
})
