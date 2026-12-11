// Pure filtering/sorting for the winners table (no React).
import type { ID, WinnerRecord } from '@/types'
import { normalizeText } from '@/utils/strings'

export type WinnerSort = 'newest' | 'oldest'

export interface WinnerFilter {
  query: string
  /** Prize id or 'all'. */
  prizeId: string
  /** Department or 'all'. */
  department: string
  sort: WinnerSort
}

export const ALL = 'all'

export const DEFAULT_WINNER_FILTER: WinnerFilter = { query: '', prizeId: ALL, department: ALL, sort: 'newest' }

/** Search (name or employee id, diacritic-insensitive), prize and department filters, sorted by sequence. */
export function filterWinners(winners: readonly WinnerRecord[], f: WinnerFilter): WinnerRecord[] {
  const q = normalizeText(f.query)
  const out = winners.filter((w) => {
    if (f.prizeId !== ALL && w.prizeId !== f.prizeId) return false
    if (f.department !== ALL && (w.snapshot.department ?? '') !== f.department) return false
    if (q === '') return true
    return (
      normalizeText(w.snapshot.fullName).includes(q) || normalizeText(w.snapshot.employeeId ?? '').includes(q)
    )
  })
  out.sort((a, b) => (f.sort === 'newest' ? b.sequence - a.sequence : a.sequence - b.sequence))
  return out
}

/** Records of the batch holding the highest sequence (what undo would remove), in sequence order. */
export function lastBatch(winners: readonly WinnerRecord[]): WinnerRecord[] {
  if (winners.length === 0) return []
  let last = winners[0]!
  for (const w of winners) if (w.sequence > last.sequence) last = w
  return winners.filter((w) => w.batchId === last.batchId).sort((a, b) => a.sequence - b.sequence)
}

export function countBatches(winners: readonly WinnerRecord[]): number {
  return new Set(winners.map((w) => w.batchId)).size
}

/** Short, human-friendly batch label (first 6 chars of the uuid part). */
export function shortBatchId(batchId: ID): string {
  const tail = batchId.includes(':') ? batchId.slice(batchId.lastIndexOf(':') + 1) : batchId
  return tail.slice(0, 6).toUpperCase()
}
