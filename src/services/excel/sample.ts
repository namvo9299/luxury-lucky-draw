// Deterministic sample data (SPEC §8). Pure TS: no randomness.
import * as XLSX from 'xlsx'
import type { Participant } from '@/types'
import type { PrizeInput } from '@/services/draw/commands'
import { participantIdFor } from '@/utils/ids'
import { normalizeText } from '@/utils/strings'
import { PARTICIPANT_COL_WIDTHS, TEMPLATE_HEADERS, TEMPLATE_SHEET_NAME } from './template'

const FAMILY_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ'] as const
const MIDDLE_NAMES = ['Văn', 'Thị', 'Minh', 'Đức', 'Ngọc', 'Thanh', 'Quốc', 'Hoàng', 'Gia', 'Bảo', 'Xuân'] as const
const GIVEN_NAMES = [
  'An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Hải', 'Hạnh', 'Hiếu', 'Hoa',
  'Hùng', 'Khánh', 'Lan', 'Linh', 'Long', 'Mai', 'Nam', 'Ngân', 'Phúc', 'Quân',
  'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Tuấn', 'Uyên', 'Việt', 'Vy', 'Yến',
] as const
export const SAMPLE_DEPARTMENTS = ['IT', 'HR', 'QA', 'Finance', 'Sales', 'Marketing'] as const

function at<T>(list: readonly T[], i: number): T {
  return list[i % list.length] as T
}

function asciiSlug(text: string): string {
  return normalizeText(text).replace(/[^a-z0-9]/g, '')
}

/**
 * `count` participants with Vietnamese names, ids NV001…, departments cycling
 * through SAMPLE_DEPARTMENTS and unique ascii emails like `an.nguyen@example.com`.
 * Same input → same output.
 */
export function generateSampleParticipants(count = 60, now: string): Participant[] {
  const usedEmails = new Set<string>()
  const result: Participant[] = []
  for (let i = 0; i < count; i++) {
    const family = at(FAMILY_NAMES, i)
    const middle = at(MIDDLE_NAMES, i * 5 + Math.floor(i / FAMILY_NAMES.length))
    const given = at(GIVEN_NAMES, i * 7)
    const employeeId = `NV${String(i + 1).padStart(3, '0')}`
    const base = `${asciiSlug(given)}.${asciiSlug(family)}`
    let local = base
    for (let n = 2; usedEmails.has(local); n++) local = `${base}${n}`
    usedEmails.add(local)
    result.push({
      id: participantIdFor(employeeId),
      employeeId,
      fullName: `${family} ${middle} ${given}`,
      department: at(SAMPLE_DEPARTMENTS, i),
      email: `${local}@example.com`,
      extra: {},
      createdAt: now,
    })
  }
  return result
}

/** Sample prizes in display order (SPEC §8). */
export const SAMPLE_PRIZES: readonly PrizeInput[] = [
  { name: 'Grand Prize', description: 'The top prize of the night', value: 'MacBook Pro 14"', quantity: 1, eligibility: 'allow-previous' },
  { name: 'First Prize', description: 'Latest-generation smartphone', value: 'iPhone', quantity: 2, eligibility: 'exclude-previous' },
  { name: 'Second Prize', description: 'Fitness and health smart watch', value: 'Smart watch', quantity: 5, eligibility: 'exclude-previous' },
  { name: 'Third Prize', description: 'Wireless earbuds', value: 'AirPods', quantity: 10, eligibility: 'allow-previous' },
  { name: 'Consolation Prize', description: 'Shopping voucher', value: 'Gift voucher', quantity: 20, eligibility: 'allow-previous' },
]

/** The sample participants as an importable workbook (template layout). */
export function buildSampleWorkbook(now: string, count = 60): XLSX.WorkBook {
  const rows = generateSampleParticipants(count, now).map((p) => [p.employeeId ?? '', p.fullName, p.department ?? '', p.email ?? ''])
  const ws = XLSX.utils.aoa_to_sheet([[...TEMPLATE_HEADERS], ...rows])
  ws['!cols'] = PARTICIPANT_COL_WIDTHS.map((wch) => ({ wch }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, TEMPLATE_SHEET_NAME)
  return wb
}
