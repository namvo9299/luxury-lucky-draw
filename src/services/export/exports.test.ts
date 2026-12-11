import { makePrize, makeState, pid, T0, withWinners } from '@/tests/fixtures'
import { readBack } from '@/tests/excel'
import type { EventState } from '@/types'
import { formatDate, formatTime } from '@/utils/dates'
import {
  buildFullResultsWorkbook,
  buildParticipantsWorkbook,
  buildWinnersByPrizeWorkbook,
  buildWinnersWorkbook,
  exportFileName,
  PARTICIPANT_HEADERS,
  PRIZE_HEADERS,
  sanitizeSheetName,
  SUMMARY_PRIZE_HEADERS,
  uniqueSheetNames,
  WINNER_HEADERS,
} from './exports'

const LONG_A = 'Super Long Prize Name For Testing Purposes A'
const LONG_B = 'Super Long Prize Name For Testing Purposes B'

function fixture(): EventState {
  let s = makeState(6, [
    makePrize('p-grand', 1, 'allow-previous', { name: 'Grand: Prize/2026*' }),
    makePrize('p-long-a', 2, 'exclude-previous', { name: LONG_A }),
    makePrize('p-long-b', 2, 'allow-previous', { name: LONG_B }),
    makePrize('p-empty', 3, 'allow-previous', { name: 'Consolation' }),
  ])
  s = { ...s, event: { ...s.event, name: 'Year End Party' } }
  s.participants[0] = { ...s.participants[0]!, extra: { Shirt: 'L' } }
  // Winners appended out of prize order to check sorting by sequence.
  s = withWinners(s, 'p-long-a', [pid(2), pid(3)])
  s = withWinners(s, 'p-grand', [pid(1)])
  s = withWinners(s, 'p-long-b', [pid(4)])
  s = {
    ...s,
    winners: s.winners.map((w) => ({ ...w, snapshot: { ...w.snapshot, employeeId: w.participantId.slice(4), department: 'IT', email: 'x@y.io' } })),
  }
  return s
}

describe('sheet names', () => {
  it('sanitizes forbidden characters and length', () => {
    expect(sanitizeSheetName('Grand: Prize/2026*')).toBe('Grand Prize 2026')
    expect(sanitizeSheetName('[a]?\\b')).toBe('a b')
    expect(sanitizeSheetName('  ')).toBe('Prize')
    expect(sanitizeSheetName('x'.repeat(40))).toHaveLength(31)
  })

  it('makes names unique within 31 chars, case-insensitively', () => {
    const names = uniqueSheetNames([LONG_A, LONG_B, 'Prize', 'PRIZE'])
    expect(names[0]).toBe(LONG_A.slice(0, 31).trim())
    expect(names[1]).toMatch(/ \(2\)$/)
    expect(names[1]!.length).toBeLessThanOrEqual(31)
    expect(names[3]).toBe('PRIZE (2)')
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(4)
  })
})

describe('export builders', () => {
  it('participants workbook: headers, extra columns, row count', () => {
    const state = fixture()
    const back = readBack(buildParticipantsWorkbook(state))
    expect(Object.keys(back)).toEqual(['Participants'])
    const rows = back.Participants!
    expect(rows[0]).toEqual([...PARTICIPANT_HEADERS, 'Shirt'])
    expect(rows).toHaveLength(1 + 6)
    expect(rows[1]).toEqual(['E001', 'Person 1', 'HR', 'p1@example.com', 'L'])
  })

  it('winners workbook: exact SPEC headers, sorted by sequence, local date/time', () => {
    const back = readBack(buildWinnersWorkbook(fixture()))
    expect(Object.keys(back)).toEqual(['Winners'])
    const rows = back.Winners!
    expect(rows[0]).toEqual(['Sequence', 'Employee ID', 'Full Name', 'Department', 'Email', 'Prize Name', 'Draw Date', 'Draw Time'])
    expect(rows[0]).toEqual([...WINNER_HEADERS])
    expect(rows).toHaveLength(5)
    expect(rows.slice(1).map((r) => r[0])).toEqual(['1', '2', '3', '4'])
    expect(rows[1]).toEqual(['1', 'E002', 'Person 2', 'IT', 'x@y.io', LONG_A, formatDate(T0), formatTime(T0)])
  })

  it('winners-by-prize workbook: one sanitized unique sheet per prize in order, empty prize has headers only', () => {
    const wb = buildWinnersByPrizeWorkbook(fixture())
    expect(wb.SheetNames).toHaveLength(4)
    expect(wb.SheetNames[0]).toBe('Grand Prize 2026')
    expect(wb.SheetNames[1]).toBe(LONG_A.slice(0, 31).trim())
    expect(wb.SheetNames[2]).not.toBe(wb.SheetNames[1])
    expect(wb.SheetNames[3]).toBe('Consolation')
    for (const n of wb.SheetNames) {
      expect(n.length).toBeLessThanOrEqual(31)
      expect(n).not.toMatch(/[[\]:*?/\\]/)
    }
    const back = readBack(wb)
    expect(Object.keys(back)).toEqual(wb.SheetNames)
    expect(back[wb.SheetNames[0]!]).toHaveLength(2)
    expect(back[wb.SheetNames[1]!]).toHaveLength(3)
    expect(back[wb.SheetNames[2]!]).toHaveLength(2)
    expect(back.Consolation).toEqual([[...WINNER_HEADERS]])
  })

  it('full results workbook: Summary, Prizes, Winners, Participants', () => {
    const now = '2026-12-12T10:30:00.000Z'
    const back = readBack(buildFullResultsWorkbook(fixture(), now))
    expect(Object.keys(back)).toEqual(['Summary', 'Prizes', 'Winners', 'Participants'])

    const summary = back.Summary!
    expect(summary.slice(0, 5)).toEqual([
      ['Event', 'Year End Party', '', '', ''],
      ['Exported At', `${formatDate(now)} ${formatTime(now)}`, '', '', ''],
      ['Participants', '6', '', '', ''],
      ['Prizes', '4', '', '', ''],
      ['Total Winners', '4', '', '', ''],
    ])
    expect(summary[6]).toEqual([...SUMMARY_PRIZE_HEADERS])
    expect(summary.slice(7)).toEqual([
      ['Grand: Prize/2026*', '1', '1', '0', 'allow-previous'],
      [LONG_A, '2', '2', '0', 'exclude-previous'],
      [LONG_B, '2', '1', '1', 'allow-previous'],
      ['Consolation', '3', '0', '3', 'allow-previous'],
    ])

    expect(back.Prizes![0]).toEqual([...PRIZE_HEADERS])
    expect(back.Prizes).toHaveLength(5)
    expect(back.Prizes![1]).toEqual(['1', 'Grand: Prize/2026*', '', '', '1', '1', '0', 'allow-previous', 'Yes'])
    expect(back.Winners).toHaveLength(5)
    expect(back.Participants).toHaveLength(7)
  })

  it('handles an empty state', () => {
    const empty = makeState(0)
    expect(readBack(buildWinnersWorkbook(empty)).Winners).toEqual([[...WINNER_HEADERS]])
    expect(buildWinnersByPrizeWorkbook(empty).SheetNames).toEqual(['Winners'])
    expect(readBack(buildParticipantsWorkbook(empty)).Participants).toEqual([[...PARTICIPANT_HEADERS]])
  })
})

describe('exportFileName', () => {
  it('builds <slug>_<kind>_<yyyymmdd-hhmm>.xlsx in local time', () => {
    const d = new Date(2026, 11, 5, 9, 7)
    expect(exportFileName('Tiệc Tất Niên 2026 — Đà Nẵng!', 'winners', d)).toBe('tiec-tat-nien-2026-da-nang_winners_20261205-0907.xlsx')
    expect(exportFileName('  ***  ', 'full-results', d)).toBe('lucky-draw_full-results_20261205-0907.xlsx')
  })
})
