// Downloadable import template (SPEC §8). Pure TS.
import * as XLSX from 'xlsx'

export const TEMPLATE_SHEET_NAME = 'Participants'
export const TEMPLATE_HEADERS = ['Employee ID', 'Full Name', 'Department', 'Email'] as const

export const TEMPLATE_EXAMPLE_ROWS: readonly (readonly string[])[] = [
  ['NV001', 'Nguyễn Văn An', 'IT', 'an.nguyen@example.com'],
  ['NV002', 'Trần Thị Bình', 'HR', 'binh.tran@example.com'],
  ['NV003', 'Lê Minh Châu', 'Finance', 'chau.le@example.com'],
]

/** Column widths (characters) for the four participant columns. */
export const PARTICIPANT_COL_WIDTHS = [14, 28, 18, 32] as const

export function buildTemplateWorkbook(): XLSX.WorkBook {
  const ws = XLSX.utils.aoa_to_sheet([[...TEMPLATE_HEADERS], ...TEMPLATE_EXAMPLE_ROWS.map((r) => [...r])])
  ws['!cols'] = PARTICIPANT_COL_WIDTHS.map((wch) => ({ wch }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, TEMPLATE_SHEET_NAME)
  return wb
}
