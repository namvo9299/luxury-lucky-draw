// IndexedDB access (SPEC §7). Database `luckydraw` v1:
//   kv     — out-of-line keys; key `state` holds the EventState JSON, key `revision` a
//            counter that every change of the stored state advances (missing = 0)
//   images — keyPath `id`; image bytes + mime type
// Image bytes are stored as an ArrayBuffer (not a Blob) so they survive structured
// cloning in every engine (Blob storage is unreliable in some browsers and in
// jsdom/fake-indexeddb); the adapter API still speaks Blob.
//
// Several windows share this database. Each remembers the revision it last loaded or
// saved; a save whose revision is no longer the stored one writes nothing and fails with
// StorageError kind `conflict`, so a stale window can never overwrite newer data.
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { ID } from '@/types'
import { newId } from '@/utils/ids'
import { nowIso } from '@/utils/dates'

export const DEFAULT_DB_NAME = 'luckydraw'
export const DB_VERSION = 1
const STATE_KEY = 'state'
const REVISION_KEY = 'revision'

export interface StoredImage {
  id: ID
  data: ArrayBuffer
  mime: string
  createdAt: string
}

interface LuckyDrawSchema extends DBSchema {
  kv: { key: string; value: unknown }
  images: { key: string; value: StoredImage }
}

export type LuckyDrawDb = IDBPDatabase<LuckyDrawSchema>

/** `conflict`: another window saved since this one last loaded or saved; nothing was written. */
export type StorageErrorKind = 'unavailable' | 'blocked' | 'quota' | 'conflict' | 'unknown'

/** Storage failure with a message suitable for showing to the operator. */
export class StorageError extends Error {
  readonly kind: StorageErrorKind

  constructor(kind: StorageErrorKind, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'StorageError'
    this.kind = kind
  }
}

const MESSAGES: Record<StorageErrorKind, string> = {
  unavailable:
    'Browser storage (IndexedDB) is not available. Private browsing or strict privacy settings may block it; data will not be saved.',
  blocked: 'Browser storage is blocked by another open tab of this app. Close the other tabs and reload.',
  quota: 'Browser storage is full. Free up disk space or remove large images, then try again.',
  conflict: 'The event was changed in another window. The last change made here was not saved.',
  unknown: 'Saving to browser storage failed.',
}

function errorName(e: unknown): string {
  return typeof e === 'object' && e !== null && 'name' in e && typeof e.name === 'string' ? e.name : ''
}

export function conflictError(): StorageError {
  return new StorageError('conflict', MESSAGES.conflict)
}

/** Maps any thrown value to a StorageError (StorageErrors pass through unchanged). */
export function toStorageError(e: unknown, fallback: StorageErrorKind = 'unknown'): StorageError {
  if (e instanceof StorageError) return e
  const name = errorName(e)
  let kind: StorageErrorKind = fallback
  if (name === 'QuotaExceededError') kind = 'quota'
  else if (name === 'InvalidStateError' || name === 'SecurityError') kind = 'unavailable'
  const detail = e instanceof Error && e.message ? ` (${e.message})` : ''
  return new StorageError(kind, MESSAGES[kind] + (kind === 'unknown' ? detail : ''), e)
}

/** Opens (and creates/upgrades) the database. Throws StorageError. */
export async function openDb(name: string = DEFAULT_DB_NAME): Promise<LuckyDrawDb> {
  if (typeof indexedDB === 'undefined') throw new StorageError('unavailable', MESSAGES.unavailable)
  let rejectBlocked: (e: StorageError) => void = () => {}
  let gaveUp = false
  const blocked = new Promise<never>((_, reject) => {
    rejectBlocked = reject
  })
  const open = openDB<LuckyDrawSchema>(name, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv')
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'id' })
    },
    // An older connection in another tab refuses to close: fail instead of hanging.
    blocked() {
      gaveUp = true
      rejectBlocked(new StorageError('blocked', MESSAGES.blocked))
    },
  })
  // If the open eventually succeeds after we gave up, release the connection.
  open.then((d) => gaveUp && d.close(), () => {})
  try {
    return await Promise.race([open, blocked])
  } catch (e) {
    throw toStorageError(e, 'unavailable')
  }
}

export interface StoredState {
  /** The raw state, or undefined when nothing has been saved yet. */
  state: unknown
  revision: number
}

export interface StorageAdapter {
  /** The stored state and its revision, read in one transaction. */
  loadState(): Promise<StoredState>
  loadRevision(): Promise<number>
  /**
   * Writes the state if the stored revision is still `expectedRevision`, otherwise writes
   * nothing and throws a `conflict` StorageError. Resolves with the new revision after the
   * transaction has committed.
   */
  saveState(state: unknown, expectedRevision: number): Promise<number>
  /** Replaces the state and all images with the given ones, whatever is stored (all or nothing). Resolves with the new revision. */
  replaceAll(state: unknown, images: readonly { id: ID; blob: Blob }[]): Promise<number>
  /** Deletes the state and every image, whatever is stored. The revision advances, so stale windows still conflict. */
  clearAll(): Promise<number>
  putImage(blob: Blob): Promise<ID>
  getImage(id: ID): Promise<Blob | undefined>
  /** Deletes images if the stored revision is still `expectedRevision`; otherwise deletes nothing and resolves with false. */
  deleteImages(ids: readonly ID[], expectedRevision: number): Promise<boolean>
  /** Ids of stored images, optionally only those stored before `before` (ISO time). */
  listImageIds(before?: string): Promise<ID[]>
}

type StoreName = 'kv' | 'images'
type WriteTx = IDBPTransaction<LuckyDrawSchema, StoreName[], 'readwrite'>

function toRevision(v: unknown): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0
}

/**
 * Runs `write` and advances the revision in one transaction (readwrite transactions on the
 * same stores never overlap, in any window). With `expected`, throws a conflict without
 * writing when the stored revision differs.
 */
async function commit(
  d: LuckyDrawDb,
  stores: StoreName[],
  expected: number | undefined,
  write: (tx: WriteTx) => Promise<unknown>[],
): Promise<number> {
  const tx = d.transaction(stores, 'readwrite')
  const kv = tx.objectStore('kv')
  const stored = toRevision(await kv.get(REVISION_KEY))
  if (expected !== undefined && stored !== expected) {
    await tx.done
    throw conflictError()
  }
  const next = stored + 1
  await Promise.all([...write(tx), kv.put(next, REVISION_KEY), tx.done])
  return next
}

async function toStored(id: ID, blob: Blob): Promise<StoredImage> {
  return { id, data: await blob.arrayBuffer(), mime: blob.type || 'application/octet-stream', createdAt: nowIso() }
}

/** IndexedDB-backed StorageAdapter. The connection is opened lazily and reused. */
export function createIdbStorage(dbName: string = DEFAULT_DB_NAME): StorageAdapter {
  let dbPromise: Promise<LuckyDrawDb> | null = null

  function db(): Promise<LuckyDrawDb> {
    if (!dbPromise) {
      dbPromise = openDb(dbName).then(
        (d) => {
          // Another tab wants to upgrade/delete: let it, and reopen on next use.
          d.addEventListener('versionchange', () => {
            d.close()
            dbPromise = null
          })
          return d
        },
        (e: unknown) => {
          dbPromise = null
          throw e
        },
      )
    }
    return dbPromise
  }

  async function run<T>(fn: (d: LuckyDrawDb) => Promise<T>): Promise<T> {
    const d = await db()
    try {
      return await fn(d)
    } catch (e) {
      throw toStorageError(e)
    }
  }

  return {
    loadState: () =>
      run(async (d) => {
        const { store } = d.transaction('kv')
        const [state, revision] = await Promise.all([store.get(STATE_KEY), store.get(REVISION_KEY)])
        return { state, revision: toRevision(revision) }
      }),
    loadRevision: () => run(async (d) => toRevision(await d.get('kv', REVISION_KEY))),
    saveState: (state, expectedRevision) =>
      run((d) => commit(d, ['kv'], expectedRevision, (tx) => [tx.objectStore('kv').put(state, STATE_KEY)])),
    replaceAll: async (state, images) => {
      // Bytes are read first: a transaction closes while waiting for anything but its own requests.
      const stored = await Promise.all(images.map(({ id, blob }) => toStored(id, blob)))
      return run((d) =>
        commit(d, ['kv', 'images'], undefined, (tx) => {
          const store = tx.objectStore('images')
          return [tx.objectStore('kv').put(state, STATE_KEY), store.clear(), ...stored.map((image) => store.put(image))]
        }),
      )
    },
    clearAll: () =>
      run((d) =>
        commit(d, ['kv', 'images'], undefined, (tx) => [tx.objectStore('kv').delete(STATE_KEY), tx.objectStore('images').clear()]),
      ),
    putImage: async (blob) => {
      const id = newId('img')
      const stored = await toStored(id, blob)
      await run((d) => d.put('images', stored))
      return id
    },
    getImage: (id) =>
      run(async (d) => {
        const rec = await d.get('images', id)
        return rec ? new Blob([new Uint8Array(rec.data)], { type: rec.mime }) : undefined
      }),
    deleteImages: (ids, expectedRevision) =>
      run(async (d) => {
        const tx = d.transaction(['kv', 'images'], 'readwrite')
        const current = toRevision(await tx.objectStore('kv').get(REVISION_KEY)) === expectedRevision
        const store = tx.objectStore('images')
        await Promise.all([...(current ? ids.map((id) => store.delete(id)) : []), tx.done])
        return current
      }),
    listImageIds: (before) =>
      run(async (d) => {
        if (before === undefined) return d.getAllKeys('images')
        const ids: ID[] = []
        for (let c = await d.transaction('images').store.openCursor(); c; c = await c.continue()) {
          if (c.value.createdAt < before) ids.push(c.value.id)
        }
        return ids
      }),
  }
}
