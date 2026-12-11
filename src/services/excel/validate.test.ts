import * as XLSX from 'xlsx'
import { makeParticipant } from '@/tests/fixtures'
import { workbookFromRows, writeBuffer } from '@/tests/excel'
import { autoMap, emptyMapping } from './mapping'
import { readWorkbook, type SheetData } from './parse'
import { validateRows, type ImportReport } from './validate'

const NOW = '2026-12-01T09:00:00.000Z'

function sheetOf(rows: unknown[][]): SheetData {
  const res = readWorkbook(writeBuffer(workbookFromRows({ S: rows })), 'in.xlsx')
  if (!res.ok || !res.value.sheets[0]) throw new Error('read failed')
  return res.value.sheets[0]
}

function run(rows: unknown[][], existing = [makeParticipant(900)]): ImportReport {
  const sheet = sheetOf(rows)
  return validateRows(sheet, autoMap(sheet.headers), existing, NOW)
}

const HEAD = ['Employee ID', 'Full Name', 'Department', 'Email']

describe('validateRows', () => {
  it('builds participants from valid rows', () => {
    const r = run([HEAD, ['nv001', 'Nguyễn Văn An', 'IT', 'an@example.com'], [' NV002 ', 'Trần Thị Bình', '', '']])
    expect(r.issues).toEqual([])
    expect(r.stats).toEqual({ totalRows: 2, valid: 2, duplicatesInFile: 0, duplicatesExisting: 0, invalid: 0, emptySkipped: 0, warnings: 0 })
    expect(r.valid[0]).toEqual({
      id: 'emp:NV001',
      employeeId: 'nv001',
      fullName: 'Nguyễn Văn An',
      department: 'IT',
      email: 'an@example.com',
      extra: {},
      createdAt: NOW,
    })
    expect(r.valid[1]).toEqual({ id: 'emp:NV002', employeeId: 'NV002', fullName: 'Trần Thị Bình', extra: {}, createdAt: NOW })
  })

  it('maps Vietnamese headers end to end', () => {
    const r = run([['Mã NV', 'Họ tên', 'Bộ phận', 'Ghi chú'], ['A1', 'Lê Minh Châu', 'Kế toán', 'VIP']])
    expect(r.valid).toHaveLength(1)
    expect(r.valid[0]).toMatchObject({ id: 'emp:A1', fullName: 'Lê Minh Châu', department: 'Kế toán', extra: { 'Ghi chú': 'VIP' } })
  })

  it('stringifies numeric employee ids', () => {
    const r = run([HEAD, [1001, 'A', 'IT', ''], [1002, 'B', 'IT', '']])
    expect(r.valid.map((p) => [p.id, p.employeeId])).toEqual([
      ['emp:1001', '1001'],
      ['emp:1002', '1002'],
    ])
  })

  it('rejects missing and too-long names with 1-based Excel row numbers', () => {
    const r = run([[], HEAD, ['E1', '', 'IT', ''], ['E2', 'x'.repeat(121), 'IT', ''], ['E3', 'y'.repeat(120), 'IT', '']])
    // Header is Excel row 2, so data starts at row 3.
    expect(r.issues.map((i) => [i.rowNumber, i.severity, i.code, i.field])).toEqual([
      [3, 'error', 'MISSING_NAME', 'fullName'],
      [4, 'error', 'NAME_TOO_LONG', 'fullName'],
    ])
    expect(r.stats).toMatchObject({ totalRows: 3, valid: 1, invalid: 2 })
  })

  it('warns on missing employee id but keeps the row', () => {
    const r = run([HEAD, ['', 'Võ Thị Hoa', 'QA', '']])
    expect(r.valid).toHaveLength(1)
    expect(r.valid[0]?.id.startsWith('gen:')).toBe(true)
    expect(r.valid[0]?.employeeId).toBeUndefined()
    expect(r.issues).toEqual([expect.objectContaining({ rowNumber: 2, severity: 'warning', code: 'MISSING_EMPLOYEE_ID' })])
    expect(r.stats.warnings).toBe(1)
  })

  it('flags duplicate ids within the file (first kept) and against existing participants', () => {
    const existing = [makeParticipant(1, { employeeId: 'E001' })]
    const r = run(
      [HEAD, ['X1', 'A', '', ''], ['x1 ', 'B', '', ''], ['e001', 'C', '', ''], ['E001', 'D', '', ''], ['X2', 'E', '', '']],
      existing,
    )
    expect(r.valid.map((p) => p.fullName)).toEqual(['A', 'E'])
    expect(r.issues.map((i) => [i.rowNumber, i.code])).toEqual([
      [3, 'DUPLICATE_IN_FILE'],
      [4, 'DUPLICATE_EXISTING'],
      [5, 'DUPLICATE_IN_FILE'],
    ])
    expect(r.stats).toMatchObject({ valid: 2, duplicatesInFile: 2, duplicatesExisting: 1, invalid: 0 })
  })

  it('does not let an invalid row claim an employee id', () => {
    const r = run([HEAD, ['X1', '', '', ''], ['X1', 'Real', '', '']])
    expect(r.valid.map((p) => p.fullName)).toEqual(['Real'])
    expect(r.issues.map((i) => i.code)).toEqual(['MISSING_NAME'])
  })

  it('warns POSSIBLE_DUPLICATE for id-less rows sharing name+department, keeping both', () => {
    const existing = [makeParticipant(5, { fullName: 'Đỗ Văn Nam', department: 'Sales' })]
    const r = run(
      [HEAD, ['', 'Bùi Thị Lan', 'HR', ''], ['', 'bui thi  lan', 'hr', ''], ['', 'Do Van Nam', 'SALES', ''], ['', 'Bùi Thị Lan', 'IT', '']],
      existing,
    )
    expect(r.valid).toHaveLength(4)
    const dupRows = r.issues.filter((i) => i.code === 'POSSIBLE_DUPLICATE').map((i) => i.rowNumber)
    expect(dupRows).toEqual([2, 3, 4])
  })

  it('warns on invalid email but keeps the row and value', () => {
    const r = run([HEAD, ['E9', 'A', 'IT', 'not-an-email']])
    expect(r.valid[0]?.email).toBe('not-an-email')
    expect(r.issues).toEqual([expect.objectContaining({ code: 'INVALID_EMAIL', severity: 'warning', field: 'email' })])
  })

  it('skips fully empty rows', () => {
    const r = run([HEAD, ['E1', 'A', '', ''], ['', '', '', ''], ['E2', 'B', '', '']])
    expect(r.stats).toMatchObject({ totalRows: 3, valid: 2, emptySkipped: 1 })
    expect(r.valid.map((p) => p.fullName)).toEqual(['A', 'B'])
  })

  it('puts unmapped non-empty columns into extra keyed by header', () => {
    const r = run([[...HEAD, 'Shirt', 'Note'], ['E1', 'A', 'IT', '', 'L', ''], ['E2', 'B', 'IT', '', '', 'veg']])
    expect(r.valid.map((p) => p.extra)).toEqual([{ Shirt: 'L' }, { Note: 'veg' }])
  })

  it('reports a single MAPPING_MISSING_NAME error when no name column is mapped', () => {
    const sheet = sheetOf([HEAD, ['E1', 'A', '', ''], ['', '', '', ''], ['E2', 'B', '', '']])
    const r = validateRows(sheet, { ...autoMap(sheet.headers), fullName: null }, [], NOW)
    expect(r.valid).toEqual([])
    expect(r.issues).toEqual([expect.objectContaining({ code: 'MAPPING_MISSING_NAME', severity: 'error', rowNumber: 0 })])
    expect(r.stats).toMatchObject({ totalRows: 3, valid: 0, invalid: 2, emptySkipped: 1 })
  })

  it('reports EMPTY_SHEET for a sheet with no data', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), 'Blank')
    const res = readWorkbook(writeBuffer(wb), 'b.xlsx')
    if (!res.ok || !res.value.sheets[0]) throw new Error('read failed')
    const r = validateRows(res.value.sheets[0], emptyMapping(), [], NOW)
    expect(r.issues.map((i) => i.code)).toEqual(['EMPTY_SHEET'])

    const headerOnly = sheetOf([HEAD])
    expect(validateRows(headerOnly, autoMap(headerOnly.headers), [], NOW).issues.map((i) => i.code)).toEqual(['EMPTY_SHEET'])
  })
})
