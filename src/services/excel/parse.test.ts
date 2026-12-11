import * as XLSX from 'xlsx'
import { textBuffer, workbookFromRows, writeBuffer } from '@/tests/excel'
import { checkFileSize, MAX_IMPORT_BYTES, readWorkbook, type SheetData } from './parse'

function firstSheet(data: ArrayBuffer, fileName: string): SheetData {
  const res = readWorkbook(data, fileName)
  if (!res.ok) throw new Error(`readWorkbook failed: ${res.error.code}`)
  const sheet = res.value.sheets[0]
  if (!sheet) throw new Error('no sheet')
  return sheet
}

describe('readWorkbook', () => {
  it('reads a valid xlsx into headers and string rows', () => {
    const wb = workbookFromRows({
      Staff: [
        ['Employee ID', 'Full Name', 'Department', 'Email'],
        ['NV001', 'Nguyễn Văn An', 'IT', 'an@example.com'],
        ['NV002', '  Trần Thị Bình  ', 'HR', ''],
      ],
    })
    const sheet = firstSheet(writeBuffer(wb), 'staff.xlsx')
    expect(sheet.name).toBe('Staff')
    expect(sheet.headerRowIndex).toBe(0)
    expect(sheet.headers).toEqual(['Employee ID', 'Full Name', 'Department', 'Email'])
    expect(sheet.rows).toEqual([
      ['NV001', 'Nguyễn Văn An', 'IT', 'an@example.com'],
      ['NV002', 'Trần Thị Bình', 'HR', ''],
    ])
  })

  it('reads legacy .xls (BIFF8)', () => {
    const wb = workbookFromRows({ S: [['Name'], ['Lê Minh Châu']] })
    const sheet = firstSheet(writeBuffer(wb, 'biff8'), 'old.XLS')
    expect(sheet.rows).toEqual([['Lê Minh Châu']])
  })

  it('decodes UTF-8 CSV with BOM, keeping diacritics and leading zeros', () => {
    const csv = '﻿Mã NV,Họ và tên,Phòng ban\n001,Nguyễn Văn Đức,Kế toán\n002,"Phạm, Thị Hà",Nhân sự\n'
    const sheet = firstSheet(textBuffer(csv), 'list.csv')
    expect(sheet.headers).toEqual(['Mã NV', 'Họ và tên', 'Phòng ban'])
    expect(sheet.rows).toEqual([
      ['001', 'Nguyễn Văn Đức', 'Kế toán'],
      ['002', 'Phạm, Thị Hà', 'Nhân sự'],
    ])
  })

  it('stringifies numbers without float artifacts, dates as yyyy-mm-dd, booleans, formula results', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['ID', 'Name', 'Joined', 'Active', 'Score', 'Total'],
      [1001, 'A', new Date(2026, 0, 15), true, 0.1 + 0.2, 0],
      [1002.0, 'B', new Date(2025, 11, 31), false, 12.5, 0],
    ])
    ws['F2'] = { t: 'n', v: 3, f: '1+2' }
    ws['F3'] = { t: 's', v: 'ok', f: 'IF(TRUE,"ok","no")' }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'S')
    const sheet = firstSheet(writeBuffer(wb), 'a.xlsx')
    expect(sheet.rows).toEqual([
      ['1001', 'A', '2026-01-15', 'TRUE', '0.3', '3'],
      ['1002', 'B', '2025-12-31', 'FALSE', '12.5', 'ok'],
    ])
  })

  it('uses the first non-empty row as header and names blank/duplicate headers', () => {
    const wb = workbookFromRows({
      S: [[], ['', '', ''], ['Email', '', 'email', 'Name'], ['a@x.io', 'note', 'b@x.io', 'An']],
    })
    const sheet = firstSheet(writeBuffer(wb), 'a.xlsx')
    expect(sheet.headerRowIndex).toBe(2)
    expect(sheet.headers).toEqual(['Email', 'Column B', 'email (2)', 'Name'])
    expect(sheet.rows).toEqual([['a@x.io', 'note', 'b@x.io', 'An']])
  })

  it('keeps blank rows between data, drops trailing ones', () => {
    const wb = workbookFromRows({ S: [['Name'], ['A'], [''], ['B'], [''], ['']] })
    const sheet = firstSheet(writeBuffer(wb), 'a.xlsx')
    expect(sheet.rows).toEqual([['A'], [''], ['B']])
  })

  it('lists empty sheets with no headers and no rows', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), 'Empty')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Name'], ['A']]), 'Data')
    const res = readWorkbook(writeBuffer(wb), 'a.xlsx')
    expect(res.ok && res.value.sheets.map((s) => [s.name, s.headers.length, s.rows.length])).toEqual([
      ['Empty', 0, 0],
      ['Data', 1, 1],
    ])
  })

  it('rejects unsupported extensions', () => {
    const res = readWorkbook(textBuffer('x'), 'people.pdf')
    expect(res.ok ? null : res.error.code).toBe('UNSUPPORTED_FILE')
    const none = readWorkbook(textBuffer('x'), 'people')
    expect(none.ok ? null : none.error.code).toBe('UNSUPPORTED_FILE')
  })

  it('rejects garbage bytes in an .xlsx as unreadable', () => {
    const res = readWorkbook(new Uint8Array([1, 2, 3, 4, 5, 6]).buffer, 'broken.xlsx')
    expect(res.ok ? null : res.error.code).toBe('UNREADABLE_FILE')
    const zipLike = readWorkbook(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]).buffer, 'broken.xlsx')
    expect(zipLike.ok ? null : zipLike.error.code).toBe('UNREADABLE_FILE')
    const xls = readWorkbook(new Uint8Array([1, 2, 3, 4]).buffer, 'broken.xls')
    expect(xls.ok ? null : xls.error.code).toBe('UNREADABLE_FILE')
  })

  it('rejects files over 10 MB', () => {
    expect(checkFileSize(MAX_IMPORT_BYTES).ok).toBe(true)
    const big = checkFileSize(MAX_IMPORT_BYTES + 1)
    expect(big.ok ? null : big.error.code).toBe('FILE_TOO_LARGE')
    const res = readWorkbook(new ArrayBuffer(MAX_IMPORT_BYTES + 1), 'big.csv')
    expect(res.ok ? null : res.error.code).toBe('FILE_TOO_LARGE')
  })
})
