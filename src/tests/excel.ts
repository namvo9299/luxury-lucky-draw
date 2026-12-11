// Test helpers for Excel round-trips (imported only by *.test.ts).
import * as XLSX from 'xlsx'

export function workbookFromRows(sheets: Record<string, unknown[][]>): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name)
  return wb
}

export function writeBuffer(wb: XLSX.WorkBook, bookType: XLSX.BookType = 'xlsx'): ArrayBuffer {
  return XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer
}

export function textBuffer(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text)
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  return copy.buffer
}

/** Reads a written workbook back as arrays of trimmed cell strings per sheet. */
export function readBack(wb: XLSX.WorkBook): Record<string, string[][]> {
  const back = XLSX.read(writeBuffer(wb), { type: 'array' })
  const out: Record<string, string[][]> = {}
  for (const name of back.SheetNames) {
    const ws = back.Sheets[name]
    out[name] = ws ? XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '' }) : []
  }
  return out
}
