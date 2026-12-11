import { formatDate, formatTime, nowIso } from './dates'
import { newId, normalizeEmployeeId, participantIdFor } from './ids'
import { normalizeText } from './strings'

describe('ids', () => {
  it('newId is prefixed and unique', () => {
    const a = newId('x')
    expect(a).toMatch(/^x:[0-9a-f-]{36}$/)
    expect(newId('x')).not.toBe(a)
  })

  it('normalizeEmployeeId trims and uppercases', () => {
    expect(normalizeEmployeeId('  ab-12 ')).toBe('AB-12')
  })

  it('participantIdFor uses emp: for employee ids and gen: otherwise', () => {
    expect(participantIdFor(' e001 ')).toBe('emp:E001')
    expect(participantIdFor('   ')).toMatch(/^gen:/)
    expect(participantIdFor()).toMatch(/^gen:/)
  })
})

describe('normalizeText', () => {
  it('trims, collapses whitespace, strips diacritics incl. đ, lowercases', () => {
    expect(normalizeText('  Nguyễn   Văn\tĐức ')).toBe('nguyen van duc')
    expect(normalizeText('Phòng Ban')).toBe('phong ban')
    expect(normalizeText('MÃ NV')).toBe('ma nv')
    expect(normalizeText('Họ và tên')).toBe('ho va ten')
  })
})

describe('dates', () => {
  it('formats local date and time', () => {
    const iso = new Date(2026, 0, 5, 9, 3, 7).toISOString()
    expect(formatDate(iso)).toBe('2026-01-05')
    expect(formatTime(iso)).toBe('09:03:07')
  })

  it('returns empty strings for invalid input', () => {
    expect(formatDate('nope')).toBe('')
    expect(formatTime('')).toBe('')
  })

  it('nowIso returns a parseable ISO string', () => {
    expect(Number.isNaN(Date.parse(nowIso()))).toBe(false)
  })
})
