// Loading persisted state (SPEC §7). Never overwrites stored data it cannot read.
import { createEmptyState } from '@/constants'
import type { EventState } from '@/types'
import type { StorageAdapter } from './db'
import { migrate } from './migrations'

export interface InitialLoad {
  state: EventState
  /** Revision of the stored copy (see db.ts); the next save must name it. */
  revision: number
  /** Set when stored data exists but could not be read; the stored copy is left untouched. */
  recoveryError?: string
  /** The unreadable stored value, so the UI can offer to download it. */
  corruptRaw?: unknown
}

/**
 * Reads and migrates the stored state. Nothing stored → empty state.
 * Unreadable data → empty state + recoveryError + corruptRaw (storage is not written).
 * Storage access errors (StorageError) propagate to the caller.
 */
export async function loadInitialState(storage: StorageAdapter): Promise<InitialLoad> {
  const { state: raw, revision } = await storage.loadState()
  if (raw === undefined || raw === null) return { state: createEmptyState(), revision }
  const migrated = migrate(raw)
  if (migrated.ok) return { state: migrated.value, revision }
  return { state: createEmptyState(), revision, recoveryError: migrated.error, corruptRaw: raw }
}
