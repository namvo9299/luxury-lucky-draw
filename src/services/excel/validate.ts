// Row validation for participant import (SPEC §8). Pure TS.
import type { Participant } from '@/types'
import { normalizeEmployeeId, participantIdFor } from '@/utils/ids'
import { normalizeText } from '@/utils/strings'
import type { ColumnMapping } from './mapping'
import type { SheetData } from './parse'

export const MAX_NAME_LENGTH = 120

export type ImportIssueCode =
  | 'EMPTY_SHEET'
  | 'MAPPING_MISSING_NAME'
  | 'MISSING_NAME'
  | 'NAME_TOO_LONG'
  | 'MISSING_EMPLOYEE_ID'
  | 'DUPLICATE_IN_FILE'
  | 'DUPLICATE_EXISTING'
  | 'POSSIBLE_DUPLICATE'
  | 'INVALID_EMAIL'

export type ImportIssueField = 'employeeId' | 'fullName' | 'department' | 'email'

export interface ImportIssue {
  /** 1-based Excel row number; 0 for sheet-level issues (EMPTY_SHEET, MAPPING_MISSING_NAME). */
  rowNumber: number
  severity: 'error' | 'warning'
  code: ImportIssueCode
  /** English fallback; the UI translates by `code`. */
  message: string
  field?: ImportIssueField
}

export interface ImportStats {
  /** Data rows below the header (empty ones included). */
  totalRows: number
  valid: number
  duplicatesInFile: number
  duplicatesExisting: number
  /** Rows rejected for other errors (missing/too-long name, or no name column mapped). */
  invalid: number
  emptySkipped: number
  /** Number of warning issues (all on valid rows). */
  warnings: number
}

export interface ImportReport {
  valid: Participant[]
  issues: ImportIssue[]
  stats: ImportStats
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email)
}

function nameDeptKey(fullName: string, department: string): string {
  return `${normalizeText(fullName)}|${normalizeText(department)}`
}

function cellAt(row: readonly string[], col: number | null): string {
  return col === null ? '' : (row[col] ?? '').trim()
}

/**
 * Validates mapped rows into participants. Duplicates by normalized employee id
 * (first occurrence in the file wins; ids already in `existing` are skipped).
 * Rows without an employee id are kept even when name+department repeats
 * (warning only: two people can share a name).
 */
export function validateRows(sheet: SheetData, mapping: ColumnMapping, existing: readonly Participant[], now: string): ImportReport {
  const issues: ImportIssue[] = []
  const valid: Participant[] = []
  const stats: ImportStats = {
    totalRows: sheet.rows.length,
    valid: 0,
    duplicatesInFile: 0,
    duplicatesExisting: 0,
    invalid: 0,
    emptySkipped: 0,
    warnings: 0,
  }
  const firstRowNumber = sheet.headerRowIndex + 2
  const isEmpty = (row: readonly string[]): boolean => row.every((c) => c.trim() === '')

  if (sheet.rows.length === 0 || sheet.rows.every(isEmpty)) {
    stats.emptySkipped = sheet.rows.length
    issues.push({ rowNumber: 0, severity: 'error', code: 'EMPTY_SHEET', message: `Sheet "${sheet.name}" has no data rows.` })
    return { valid, issues, stats }
  }

  if (mapping.fullName === null) {
    for (const row of sheet.rows) {
      if (isEmpty(row)) stats.emptySkipped++
      else stats.invalid++
    }
    issues.push({ rowNumber: 0, severity: 'error', code: 'MAPPING_MISSING_NAME', message: 'No column is mapped to Full Name.', field: 'fullName' })
    return { valid, issues, stats }
  }

  const mappedCols = new Set(Object.values(mapping).filter((c): c is number => c !== null))
  const existingIds = new Set(existing.flatMap((p) => (p.employeeId ? [normalizeEmployeeId(p.employeeId)] : [])))
  const existingKeys = new Set(existing.map((p) => nameDeptKey(p.fullName, p.department ?? '')))

  // Name+department occurrences across named rows in the file, for POSSIBLE_DUPLICATE.
  const fileKeyCounts = new Map<string, number>()
  for (const row of sheet.rows) {
    const name = cellAt(row, mapping.fullName)
    if (name === '') continue
    const key = nameDeptKey(name, cellAt(row, mapping.department))
    fileKeyCounts.set(key, (fileKeyCounts.get(key) ?? 0) + 1)
  }

  const seenIds = new Set<string>()
  sheet.rows.forEach((row, i) => {
    const rowNumber = firstRowNumber + i
    if (isEmpty(row)) {
      stats.emptySkipped++
      return
    }
    const fullName = cellAt(row, mapping.fullName)
    const employeeId = cellAt(row, mapping.employeeId)
    const department = cellAt(row, mapping.department)
    const email = cellAt(row, mapping.email)

    if (fullName === '') {
      stats.invalid++
      issues.push({ rowNumber, severity: 'error', code: 'MISSING_NAME', message: 'Full name is required.', field: 'fullName' })
      return
    }
    if (fullName.length > MAX_NAME_LENGTH) {
      stats.invalid++
      issues.push({
        rowNumber,
        severity: 'error',
        code: 'NAME_TOO_LONG',
        message: `Full name is longer than ${MAX_NAME_LENGTH} characters.`,
        field: 'fullName',
      })
      return
    }

    const normalizedId = employeeId === '' ? '' : normalizeEmployeeId(employeeId)
    if (normalizedId !== '') {
      if (seenIds.has(normalizedId)) {
        stats.duplicatesInFile++
        issues.push({
          rowNumber,
          severity: 'error',
          code: 'DUPLICATE_IN_FILE',
          message: `Employee ID "${employeeId}" appears earlier in the file.`,
          field: 'employeeId',
        })
        return
      }
      seenIds.add(normalizedId)
      if (existingIds.has(normalizedId)) {
        stats.duplicatesExisting++
        issues.push({
          rowNumber,
          severity: 'error',
          code: 'DUPLICATE_EXISTING',
          message: `Employee ID "${employeeId}" already exists.`,
          field: 'employeeId',
        })
        return
      }
    }

    const warn = (code: ImportIssueCode, message: string, field: ImportIssueField): void => {
      issues.push({ rowNumber, severity: 'warning', code, message, field })
      stats.warnings++
    }
    if (normalizedId === '') {
      warn('MISSING_EMPLOYEE_ID', 'Employee ID is missing.', 'employeeId')
      const key = nameDeptKey(fullName, department)
      if ((fileKeyCounts.get(key) ?? 0) > 1 || existingKeys.has(key)) {
        warn('POSSIBLE_DUPLICATE', 'Another participant has the same name and department.', 'fullName')
      }
    }
    if (email !== '' && !isValidEmail(email)) warn('INVALID_EMAIL', `"${email}" is not a valid email address.`, 'email')

    const extra: Record<string, string> = {}
    sheet.headers.forEach((header, col) => {
      if (mappedCols.has(col)) return
      const value = (row[col] ?? '').trim()
      if (value !== '') extra[header] = value
    })

    const participant: Participant = {
      id: participantIdFor(normalizedId === '' ? undefined : employeeId),
      fullName,
      extra,
      createdAt: now,
    }
    if (normalizedId !== '') participant.employeeId = employeeId
    if (department !== '') participant.department = department
    if (email !== '') participant.email = email
    valid.push(participant)
    stats.valid++
  })

  return { valid, issues, stats }
}
