import { writeBuffer } from '@/tests/excel'
import { autoMap } from './mapping'
import { readWorkbook } from './parse'
import { buildSampleWorkbook, generateSampleParticipants, SAMPLE_DEPARTMENTS, SAMPLE_PRIZES } from './sample'
import { buildTemplateWorkbook, TEMPLATE_HEADERS } from './template'
import { validateRows } from './validate'

const NOW = '2026-12-01T09:00:00.000Z'

describe('template', () => {
  it('has the Participants sheet, exact headers, widths and 3 example rows', () => {
    const wb = buildTemplateWorkbook()
    expect(wb.SheetNames).toEqual(['Participants'])
    expect(wb.Sheets.Participants?.['!cols']).toHaveLength(4)
  })

  it('round-trips through readWorkbook + autoMap + validate with zero issues', () => {
    const res = readWorkbook(writeBuffer(buildTemplateWorkbook()), 'template.xlsx')
    if (!res.ok || !res.value.sheets[0]) throw new Error('read failed')
    const sheet = res.value.sheets[0]
    expect(sheet.headers).toEqual([...TEMPLATE_HEADERS])
    const report = validateRows(sheet, autoMap(sheet.headers), [], NOW)
    expect(report.issues).toEqual([])
    expect(report.valid.map((p) => p.fullName)).toEqual(['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu'])
  })
})

describe('sample data', () => {
  it('generates 60 participants with unique ids and emails, deterministically', () => {
    const a = generateSampleParticipants(60, NOW)
    expect(a).toHaveLength(60)
    expect(new Set(a.map((p) => p.id)).size).toBe(60)
    expect(new Set(a.map((p) => p.email)).size).toBe(60)
    expect(a[0]).toMatchObject({ id: 'emp:NV001', employeeId: 'NV001', fullName: 'Nguyễn Văn An', department: 'IT', email: 'an.nguyen@example.com' })
    expect(a[59]?.employeeId).toBe('NV060')
    expect(new Set(a.map((p) => p.department))).toEqual(new Set(SAMPLE_DEPARTMENTS))
    for (const p of a) expect(p.email).toMatch(/^[a-z0-9]+\.[a-z0-9]+\d*@example\.com$/)
    expect(generateSampleParticipants(60, NOW)).toEqual(a)
  })

  it('stays unique for larger counts', () => {
    const many = generateSampleParticipants(500, NOW)
    expect(new Set(many.map((p) => p.email)).size).toBe(500)
  })

  it('defines the five sample prizes', () => {
    expect(SAMPLE_PRIZES.map((p) => [p.name, p.quantity, p.eligibility])).toEqual([
      ['Grand Prize', 1, 'allow-previous'],
      ['First Prize', 2, 'exclude-previous'],
      ['Second Prize', 5, 'exclude-previous'],
      ['Third Prize', 10, 'allow-previous'],
      ['Consolation Prize', 20, 'allow-previous'],
    ])
  })

  it('sample workbook imports cleanly', () => {
    const res = readWorkbook(writeBuffer(buildSampleWorkbook(NOW)), 'sample.xlsx')
    if (!res.ok || !res.value.sheets[0]) throw new Error('read failed')
    const sheet = res.value.sheets[0]
    const report = validateRows(sheet, autoMap(sheet.headers), [], NOW)
    expect(report.issues).toEqual([])
    expect(report.valid).toEqual(generateSampleParticipants(60, NOW))
  })
})
