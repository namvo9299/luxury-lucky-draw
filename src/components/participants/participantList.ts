// Pure list helpers for the participants page: search index, filter, sort, paging.
// Kept out of components so they can be memoized and unit-tested (10k+ rows).
import type { ID, Participant, WinnerRecord } from '@/types'
import { normalizeText } from '@/utils/strings'

export const PAGE_SIZE = 50

export type SortKey = 'name' | 'employeeId'
export type SortDir = 'asc' | 'desc'
export interface SortState {
  key: SortKey
  dir: SortDir
}

export interface IndexedParticipant {
  participant: Participant
  /** Normalized name, employee id and email joined by a separator no query can contain. */
  haystack: string
}

const SEP = '\u0001'

export function buildSearchIndex(participants: readonly Participant[]): IndexedParticipant[] {
  return participants.map((participant) => ({
    participant,
    haystack: [participant.fullName, participant.employeeId ?? '', participant.email ?? ''].map(normalizeText).join(SEP),
  }))
}

/** Filters by diacritic-insensitive query (name, employee id, email) and exact department (null = all). */
export function filterParticipants(index: readonly IndexedParticipant[], query: string, department: string | null): Participant[] {
  const q = normalizeText(query)
  const out: Participant[] = []
  for (const { participant, haystack } of index) {
    if (department !== null && participant.department !== department) continue
    if (q !== '' && !haystack.includes(q)) continue
    out.push(participant)
  }
  return out
}

const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true })

/** Returns a sorted copy (or the same array when sort is null). Missing employee ids sort last. */
export function sortParticipants(list: readonly Participant[], sort: SortState | null): readonly Participant[] {
  if (sort === null) return list
  const sign = sort.dir === 'asc' ? 1 : -1
  const copy = [...list]
  if (sort.key === 'name') {
    copy.sort((a, b) => sign * collator.compare(a.fullName, b.fullName))
  } else {
    copy.sort((a, b) => {
      const ai = a.employeeId ?? ''
      const bi = b.employeeId ?? ''
      if (ai === '' || bi === '') return ai === bi ? 0 : ai === '' ? 1 : -1
      return sign * collator.compare(ai, bi)
    })
  }
  return copy
}

export const SORT_OPTIONS = ['name-asc', 'name-desc', 'employeeId-asc', 'employeeId-desc'] as const
export type SortOption = (typeof SORT_OPTIONS)[number]

/** Sort state for a value of the compact layout's sort select; anything else means unsorted. */
export function sortFromOption(value: string): SortState | null {
  switch (value) {
    case 'name-asc':
      return { key: 'name', dir: 'asc' }
    case 'name-desc':
      return { key: 'name', dir: 'desc' }
    case 'employeeId-asc':
      return { key: 'employeeId', dir: 'asc' }
    case 'employeeId-desc':
      return { key: 'employeeId', dir: 'desc' }
    default:
      return null
  }
}

/** Next sort when a header is clicked: asc → desc → off. */
export function nextSort(current: SortState | null, key: SortKey): SortState | null {
  if (current === null || current.key !== key) return { key, dir: 'asc' }
  return current.dir === 'asc' ? { key, dir: 'desc' } : null
}

/** Winner records per participant id, ordered by sequence. */
export function groupWinsByParticipant(winners: readonly WinnerRecord[]): Map<ID, WinnerRecord[]> {
  const map = new Map<ID, WinnerRecord[]>()
  for (const w of winners) {
    const list = map.get(w.participantId)
    if (list) list.push(w)
    else map.set(w.participantId, [w])
  }
  for (const list of map.values()) list.sort((a, b) => a.sequence - b.sequence)
  return map
}

export interface PageBounds {
  /** Clamped 0-based page. */
  page: number
  pageCount: number
  /** Slice start (inclusive) and end (exclusive). */
  start: number
  end: number
}

export function pageBounds(total: number, page: number, size: number = PAGE_SIZE): PageBounds {
  const pageCount = Math.max(1, Math.ceil(total / size))
  const p = Math.min(Math.max(0, page), pageCount - 1)
  const start = p * size
  return { page: p, pageCount, start, end: Math.min(total, start + size) }
}
