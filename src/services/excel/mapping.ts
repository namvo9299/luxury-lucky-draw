// Header → field auto-mapping for participant import (SPEC §8). Pure TS.
import { FIELD_KEYS, HEADER_SYNONYMS, type FieldKey } from '@/constants/headerSynonyms'
import { normalizeText } from '@/utils/strings'

export type { FieldKey }
export { FIELD_KEYS }

/** Column index per field; null = not mapped. */
export type ColumnMapping = Record<FieldKey, number | null>

export function emptyMapping(): ColumnMapping {
  return { employeeId: null, fullName: null, department: null, email: null }
}

/** normalizeText, then split into alphanumeric words ("E-mail" → ["e","mail"], "Mã_NV" → ["ma","nv"]). */
function tokens(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t !== '')
}

function sameTokens(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i])
}

/** True when `needle` occurs as a contiguous run of whole words in `hay`. */
function containsTokens(hay: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0 || needle.length > hay.length) return false
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((t, j) => hay[i + j] === t)) return true
  }
  return false
}

interface Candidate {
  col: number
  field: FieldKey
  score: number
}

/**
 * Maps headers to fields using HEADER_SYNONYMS (EN + VI), case/diacritic-insensitive.
 * Pass 1 assigns exact matches; pass 2 assigns whole-word "contains" matches,
 * longest synonym first (so "Tên phòng ban" → department, not fullName).
 * Each column is used at most once and each field at most once; ties go to the
 * leftmost column. Full name is a single column: separate first/last name
 * columns are not combined (they map by "name" containment at best).
 */
export function autoMap(headers: readonly string[]): ColumnMapping {
  const mapping = emptyMapping()
  const usedCols = new Set<number>()
  const headerTokens = headers.map(tokens)
  const synonymTokens = FIELD_KEYS.map((field) => ({ field, syns: HEADER_SYNONYMS[field].map(tokens) }))

  const assign = (candidates: Candidate[]): void => {
    candidates.sort((a, b) => b.score - a.score || a.col - b.col || FIELD_KEYS.indexOf(a.field) - FIELD_KEYS.indexOf(b.field))
    for (const c of candidates) {
      if (mapping[c.field] !== null || usedCols.has(c.col)) continue
      mapping[c.field] = c.col
      usedCols.add(c.col)
    }
  }

  const exact: Candidate[] = []
  headerTokens.forEach((ht, col) => {
    for (const { field, syns } of synonymTokens) {
      if (syns.some((s) => sameTokens(ht, s))) exact.push({ col, field, score: 0 })
    }
  })
  assign(exact)

  const contains: Candidate[] = []
  headerTokens.forEach((ht, col) => {
    if (usedCols.has(col)) return
    for (const { field, syns } of synonymTokens) {
      if (mapping[field] !== null) continue
      const best = syns.reduce((m, s) => (containsTokens(ht, s) ? Math.max(m, s.join(' ').length) : m), 0)
      if (best > 0) contains.push({ col, field, score: best })
    }
  })
  assign(contains)

  return mapping
}
