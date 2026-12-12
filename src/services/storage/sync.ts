// Tells the other windows of this browser that the stored event changed (SPEC §7).
// Only the new revision travels; receivers reload the state from IndexedDB themselves.
import { DEFAULT_DB_NAME } from './db'

export interface SyncChannel {
  /** Announces a committed write. Never throws: a missed message is made up for on focus. */
  post(revision: number): void
  /** Calls `listener` with the revision another window has just saved. */
  listen(listener: (revision: number) => void): void
  close(): void
}

/** BroadcastChannel-backed channel, or undefined when the browser has none. */
export function createSyncChannel(name: string = DEFAULT_DB_NAME): SyncChannel | undefined {
  if (typeof BroadcastChannel === 'undefined') return undefined
  let channel: BroadcastChannel
  try {
    channel = new BroadcastChannel(name)
  } catch {
    return undefined // blocked by privacy settings
  }
  return {
    post(revision) {
      try {
        channel.postMessage({ revision })
      } catch {
        // closed, or refused by the browser
      }
    },
    listen(listener) {
      channel.onmessage = (e: MessageEvent<unknown>) => {
        const data = e.data
        if (typeof data === 'object' && data !== null && 'revision' in data && typeof data.revision === 'number') {
          listener(data.revision)
        }
      }
    },
    close: () => channel.close(),
  }
}
