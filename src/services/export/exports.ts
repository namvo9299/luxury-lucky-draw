// Excel export builders (SPEC §8). Pure: return XLSX.WorkBook, no DOM.
import * as XLSX from 'xlsx'
import type { EventState, Prize, WinnerRecord } from '@/types'
import { getPrizeProgress } from '@/services/draw/eligibility'
import { formatDate, formatTime, nowIso } from '@/utils/dates'
import { normalizeText } from '@/utils/strings'

export type ExportKind = 'participants' | 'winners' | 'winners-by-prize' | 'full-results'

export const PARTICIPANT_HEADERS = ['Employee ID', 'Full Name', 'Department', 'Email'] as const
export const WINNER_HEADERS = ['Sequence', 'Employee ID', 'Full Name', 'Department', 'Email', 'Prize Name', 'Draw Date', 'Draw Time'] as const
export const PRIZE_HEADERS = ['Order', 'Prize Name', 'Description', 'Value', 'Quantity', 'Drawn', 'Remaining', 'Eligibility', 'Enabled'] as const
export const SUMMARY_PRIZE_HEADERS = ['Prize Name', 'Quantity', 'Drawn', 'Remaining', 'Rule'] as const

export const SHEET_PARTICIPANTS = 'Participants'
export const SHEET_WINNERS = 'Winners'
export const SHEET_PRIZES = 'Prizes'
export const SHEET_SUMMARY = 'Summary'

const MAX_SHEET_NAME = 31

type Cell = string | number
type Row = Cell[]

function sheet(rows: Row[], widths: readonly number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = widths.map((wch) => ({ wch }))
  // SheetJS Community Edition does not write frozen panes; the header row is not frozen.
  return ws
}

function sortedPrizes(state: EventState): Prize[] {
  return [...state.prizes].sort((a, b) => a.order - b.order)
}

function winnerRow(w: WinnerRecord): Row {
  return [
    w.sequence,
    w.snapshot.employeeId ?? '',
    w.snapshot.fullName,
    w.snapshot.department ?? '',
    w.snapshot.email ?? '',
    w.prizeName,
    formatDate(w.drawnAt),
    formatTime(w.drawnAt),
  ]
}

const WINNER_WIDTHS = [10, 14, 28, 18, 32, 24, 12, 10] as const

function winnersSheet(winners: readonly WinnerRecord[]): XLSX.WorkSheet {
  const rows = [...winners].sort((a, b) => a.sequence - b.sequence).map(winnerRow)
  return sheet([[...WINNER_HEADERS], ...rows], WINNER_WIDTHS)
}

function participantsSheet(state: EventState): XLSX.WorkSheet {
  // Extra columns in order of first appearance.
  const extraKeys: string[] = []
  const seen = new Set<string>()
  for (const p of state.participants) {
    for (const k of Object.keys(p.extra)) {
      if (!seen.has(k)) {
        seen.add(k)
        extraKeys.push(k)
      }
    }
  }
  const rows: Row[] = state.participants.map((p) => [
    p.employeeId ?? '',
    p.fullName,
    p.department ?? '',
    p.email ?? '',
    ...extraKeys.map((k) => p.extra[k] ?? ''),
  ])
  return sheet([[...PARTICIPANT_HEADERS, ...extraKeys], ...rows], [14, 28, 18, 32, ...extraKeys.map(() => 18)])
}

function prizesSheet(state: EventState): XLSX.WorkSheet {
  const rows: Row[] = sortedPrizes(state).map((p, i) => {
    const progress = getPrizeProgress(state, p.id)
    return [
      i + 1,
      p.name,
      p.description,
      p.value ?? '',
      p.quantity,
      progress?.drawn ?? 0,
      progress?.remaining ?? p.quantity,
      p.eligibility,
      p.enabled ? 'Yes' : 'No',
    ]
  })
  return sheet([[...PRIZE_HEADERS], ...rows], [8, 24, 32, 20, 10, 8, 10, 18, 9])
}

function summarySheet(state: EventState, now: string): XLSX.WorkSheet {
  const prizeRows: Row[] = sortedPrizes(state).map((p) => {
    const progress = getPrizeProgress(state, p.id)
    return [p.name, p.quantity, progress?.drawn ?? 0, progress?.remaining ?? p.quantity, p.eligibility]
  })
  const rows: Row[] = [
    ['Event', state.event.name],
    ['Exported At', `${formatDate(now)} ${formatTime(now)}`],
    ['Participants', state.participants.length],
    ['Prizes', state.prizes.length],
    ['Total Winners', state.winners.length],
    [],
    [...SUMMARY_PRIZE_HEADERS],
    ...prizeRows,
  ]
  return sheet(rows, [24, 22, 10, 10, 18])
}

/** Index of the per-prize table header row in the Summary sheet (0-based). */
export const SUMMARY_PRIZE_TABLE_ROW = 6

function book(sheets: readonly (readonly [string, XLSX.WorkSheet])[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  for (const [name, ws] of sheets) XLSX.utils.book_append_sheet(wb, ws, name)
  return wb
}

/**
 * Excel-safe sheet name: strips `[]:*?/\`, collapses whitespace, trims leading/trailing
 * apostrophes, ≤31 chars, never empty or the reserved "History".
 */
export function sanitizeSheetName(name: string, fallback = 'Prize'): string {
  let s = name
    .replace(/[[\]:*?/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
  if (s === '' || s.toLowerCase() === 'history') s = s === '' ? fallback : `${s} sheet`
  return s.slice(0, MAX_SHEET_NAME).trim()
}

/** Sanitized names made unique (case-insensitive, as Excel requires) with " (2)", " (3)" … suffixes within 31 chars. */
export function uniqueSheetNames(names: readonly string[]): string[] {
  const used = new Set<string>()
  return names.map((raw) => {
    const base = sanitizeSheetName(raw)
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) {
      const suffix = ` (${n})`
      name = `${base.slice(0, MAX_SHEET_NAME - suffix.length).trimEnd()}${suffix}`
    }
    used.add(name.toLowerCase())
    return name
  })
}

/** Sheet "Participants": Employee ID, Full Name, Department, Email, then any extra columns. */
export function buildParticipantsWorkbook(state: EventState): XLSX.WorkBook {
  return book([[SHEET_PARTICIPANTS, participantsSheet(state)]])
}

/** Sheet "Winners": all winners sorted by sequence. */
export function buildWinnersWorkbook(state: EventState): XLSX.WorkBook {
  return book([[SHEET_WINNERS, winnersSheet(state.winners)]])
}

/** One sheet per prize in display order (prizes without winners get headers only). */
export function buildWinnersByPrizeWorkbook(state: EventState): XLSX.WorkBook {
  const prizes = sortedPrizes(state)
  const names = uniqueSheetNames(prizes.map((p) => p.name))
  if (prizes.length === 0) return book([[SHEET_WINNERS, winnersSheet([])]])
  return book(prizes.map((p, i) => [names[i] ?? `Prize ${i + 1}`, winnersSheet(state.winners.filter((w) => w.prizeId === p.id))] as const))
}

/** Sheets Summary, Prizes, Winners, Participants. */
export function buildFullResultsWorkbook(state: EventState, now: string = nowIso()): XLSX.WorkBook {
  return book([
    [SHEET_SUMMARY, summarySheet(state, now)],
    [SHEET_PRIZES, prizesSheet(state)],
    [SHEET_WINNERS, winnersSheet(state.winners)],
    [SHEET_PARTICIPANTS, participantsSheet(state)],
  ])
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Ascii, lowercase, dash-separated slug; "lucky-draw" when nothing is left. */
export function slugify(text: string): string {
  const slug = normalizeText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug === '' ? 'lucky-draw' : slug
}

/** `<slug>_<kind>_<yyyymmdd-hhmm>.xlsx` using local time. */
export function exportFileName(eventName: string, kind: string, date: Date): string {
  const stamp = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}`
  return `${slugify(eventName)}_${kind}_${stamp}.xlsx`
}
