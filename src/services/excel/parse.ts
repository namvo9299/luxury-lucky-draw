// Workbook reading for participant import (SPEC §8). Pure TS: no React, no DOM.
import * as XLSX from 'xlsx'
import type { Result } from '@/types'
import { err, ok } from '@/utils/result'

/** Maximum accepted import size: 10 MB. */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024

export const SUPPORTED_EXTENSIONS = ['xlsx', 'xls', 'csv'] as const
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number]

export type ImportErrorCode = 'UNSUPPORTED_FILE' | 'UNREADABLE_FILE' | 'NO_SHEETS' | 'FILE_TOO_LARGE'

export interface ImportError {
  code: ImportErrorCode
  /** English fallback; the UI translates by `code`. */
  message: string
  /** FILE_TOO_LARGE only. */
  maxBytes?: number
}

export interface SheetData {
  name: string
  /** Unique, non-empty column names ("Column C", "Email (2)" for blank/duplicate headers). */
  headers: string[]
  /** Data rows below the header row, each padded to `headers.length`. Trailing empty rows are dropped. */
  rows: string[][]
  /** 0-based sheet row index of the header row (Excel row number = headerRowIndex + 1). -1 for an empty sheet. */
  headerRowIndex: number
}

export interface WorkbookData {
  sheets: SheetData[]
}

/** Lowercase extension of a file name, or '' when there is none. */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot < 0 ? '' : fileName.slice(dot + 1).trim().toLowerCase()
}

export function isSupportedFile(fileName: string): boolean {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(fileExtension(fileName))
}

/** Rejects files over MAX_IMPORT_BYTES. Call before reading the file contents. */
export function checkFileSize(bytes: number): Result<void, ImportError> {
  if (bytes > MAX_IMPORT_BYTES) {
    return err({ code: 'FILE_TOO_LARGE', message: 'The file is larger than 10 MB.', maxBytes: MAX_IMPORT_BYTES })
  }
  return ok(undefined)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Numbers as plain strings without float artifacts (1001 → "1001", 0.1+0.2 → "0.3"). */
function numberToString(v: number): string {
  if (!Number.isFinite(v)) return ''
  if (Number.isSafeInteger(v)) return String(v)
  return String(Number(v.toPrecision(15)))
}

/**
 * SheetJS returns calendar dates as UTC instants (midnight UTC for date-only cells),
 * so the calendar day is read with UTC getters to stay timezone-independent.
 */
function dateToString(d: Date): string {
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

/** Converts one cell to a trimmed string. Formula cells use their cached result. */
export function cellToString(cell: XLSX.CellObject | undefined): string {
  if (!cell) return ''
  const v = cell.v
  switch (cell.t) {
    case 'n':
      return typeof v === 'number' ? numberToString(v) : ''
    case 'd':
      return v instanceof Date ? dateToString(v) : typeof v === 'string' ? dateToString(new Date(v)) : ''
    case 'b':
      return v ? 'TRUE' : 'FALSE'
    case 'e':
      return (cell.w ?? '').trim()
    case 'z':
      return ''
    default:
      if (v instanceof Date) return dateToString(v)
      return v === undefined || v === null ? '' : String(v).trim()
  }
}

function uniqueHeaders(raw: string[], firstCol: number): string[] {
  const used = new Set<string>()
  return raw.map((h, i) => {
    const base = h === '' ? `Column ${XLSX.utils.encode_col(firstCol + i)}` : h
    let name = base
    let n = 2
    while (used.has(name.toLowerCase())) name = `${base} (${n++})`
    used.add(name.toLowerCase())
    return name
  })
}

function isEmptyRow(row: readonly string[]): boolean {
  return row.every((c) => c === '')
}

/** Converts a worksheet to header + string rows. */
export function sheetToData(name: string, ws: XLSX.WorkSheet | undefined): SheetData {
  const empty: SheetData = { name, headers: [], rows: [], headerRowIndex: -1 }
  const ref = ws?.['!ref']
  if (!ws || !ref) return empty
  const range = XLSX.utils.decode_range(ref)

  const grid: string[][] = []
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: string[] = []
    for (let c = range.s.c; c <= range.e.c; c++) {
      row.push(cellToString(ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined))
    }
    grid.push(row)
  }

  const headerOffset = grid.findIndex((row) => !isEmptyRow(row))
  if (headerOffset < 0) return empty

  const body = grid.slice(headerOffset + 1)
  while (body.length > 0 && isEmptyRow(body[body.length - 1] ?? [])) body.pop()

  // Drop trailing columns that are empty in the header and every data row.
  const headerRow = grid[headerOffset] ?? []
  let width = headerRow.length
  while (width > 0 && headerRow[width - 1] === '' && body.every((row) => row[width - 1] === '')) width--

  return {
    name,
    headers: uniqueHeaders(headerRow.slice(0, width), range.s.c),
    rows: body.map((row) => row.slice(0, width)),
    headerRowIndex: range.s.r + headerOffset,
  }
}

function startsWith(bytes: Uint8Array, sig: readonly number[]): boolean {
  return sig.every((b, i) => bytes[i] === b)
}

const ZIP_SIG = [0x50, 0x4b] // "PK"
const CFB_SIG = [0xd0, 0xcf, 0x11, 0xe0]

function looksLikeText(bytes: Uint8Array): boolean {
  // HTML / SpreadsheetML saved as .xls; skip a UTF-8 BOM and leading whitespace.
  let i = startsWith(bytes, [0xef, 0xbb, 0xbf]) ? 3 : 0
  while (i < bytes.length && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)) i++
  return bytes[i] === 0x3c // '<'
}

const unreadable = (): ImportError => ({ code: 'UNREADABLE_FILE', message: 'The file could not be read as a spreadsheet.' })

/**
 * Reads an .xlsx/.xls/.csv file into string grids. CSV is decoded as UTF-8
 * (BOM stripped) and parsed without value coercion, so leading zeros and
 * Vietnamese diacritics survive.
 */
export function readWorkbook(data: ArrayBuffer, fileName: string): Result<WorkbookData, ImportError> {
  const ext = fileExtension(fileName)
  if (!isSupportedFile(fileName)) {
    return err({ code: 'UNSUPPORTED_FILE', message: `Unsupported file type "${ext ? `.${ext}` : fileName}". Use .xlsx, .xls or .csv.` })
  }
  const size = checkFileSize(data.byteLength)
  if (!size.ok) return size

  const bytes = new Uint8Array(data)
  let wb: XLSX.WorkBook
  try {
    if (ext === 'csv') {
      const text = new TextDecoder('utf-8').decode(bytes)
      wb = XLSX.read(text, { type: 'string', raw: true })
    } else {
      if (ext === 'xlsx' && !startsWith(bytes, ZIP_SIG)) return err(unreadable())
      if (ext === 'xls' && !startsWith(bytes, CFB_SIG) && !startsWith(bytes, ZIP_SIG) && !looksLikeText(bytes)) {
        return err(unreadable())
      }
      wb = XLSX.read(bytes, { type: 'array', cellDates: true })
    }
  } catch {
    return err(unreadable())
  }

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    return err({ code: 'NO_SHEETS', message: 'The workbook contains no sheets.' })
  }
  return ok({ sheets: wb.SheetNames.map((name) => sheetToData(name, wb.Sheets[name])) })
}
