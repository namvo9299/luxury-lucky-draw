// IndexedDB access (SPEC §7). Database `luckydraw` v1:
//   kv     — out-of-line keys; key `state` holds the EventState JSON
//   images — keyPath `id`; image bytes + mime type
// Image bytes are stored as an ArrayBuffer (not a Blob) so they survive structured
// cloning in every engine (Blob storage is unreliable in some browsers and in
// jsdom/fake-indexeddb); the adapter API still speaks Blob.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ID } from '@/types'
import { newId } from '@/utils/ids'
import { nowIso } from '@/utils/dates'

export const DEFAULT_DB_NAME = 'luckydraw'
export const DB_VERSION = 1
const STATE_KEY = 'state'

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

export type StorageErrorKind = 'unavailable' | 'blocked' | 'quota' | 'unknown'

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
  unknown: 'Saving to browser storage failed.',
}

function errorName(e: unknown): string {
  return typeof e === 'object' && e !== null && 'name' in e && typeof e.name === 'string' ? e.name : ''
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

export interface StorageAdapter {
  /** The stored raw state, or undefined when nothing has been saved yet. */
  loadState(): Promise<unknown>
  /** Writes the state; resolves after the transaction has committed. */
  saveState(state: unknown): Promise<void>
  putImage(blob: Blob): Promise<ID>
  /** Stores an image under a given id (backup restore), replacing any existing one. */
  putImageWithId(id: ID, blob: Blob): Promise<void>
  getImage(id: ID): Promise<Blob | undefined>
  deleteImage(id: ID): Promise<void>
  listImageIds(): Promise<ID[]>
  /** Deletes the state and every image. */
  clearAll(): Promise<void>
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
    loadState: () => run((d) => d.get('kv', STATE_KEY)),
    saveState: (state) =>
      run(async (d) => {
        const tx = d.transaction('kv', 'readwrite')
        await Promise.all([tx.store.put(state, STATE_KEY), tx.done])
      }),
    putImage: async (blob) => {
      const id = newId('img')
      const stored = await toStored(id, blob)
      await run((d) => d.put('images', stored))
      return id
    },
    putImageWithId: async (id, blob) => {
      const stored = await toStored(id, blob)
      await run((d) => d.put('images', stored))
    },
    getImage: (id) =>
      run(async (d) => {
        const rec = await d.get('images', id)
        return rec ? new Blob([new Uint8Array(rec.data)], { type: rec.mime }) : undefined
      }),
    deleteImage: (id) => run((d) => d.delete('images', id)),
    listImageIds: () => run((d) => d.getAllKeys('images')),
    clearAll: () =>
      run(async (d) => {
        const tx = d.transaction(['kv', 'images'], 'readwrite')
        await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('images').clear(), tx.done])
      }),
  }
}
