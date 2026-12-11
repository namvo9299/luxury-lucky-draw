import type { Participant } from '@/types'
import { buildSearchIndex, filterParticipants, nextSort, pageBounds, sortParticipants } from './participantList'

const p = (id: string, fullName: string, employeeId?: string, department?: string, email?: string): Participant => ({
  id,
  fullName,
  extra: {},
  createdAt: '',
  ...(employeeId ? { employeeId } : {}),
  ...(department ? { department } : {}),
  ...(email ? { email } : {}),
})

const list = [p('1', 'Nguyễn An', 'E2', 'IT', 'an@x.com'), p('2', 'Bùi Bình', undefined, 'HR'), p('3', 'Đỗ Chi', 'E10', 'IT')]

describe('participantList', () => {
  it('filters by diacritic-free query and department, never matching across fields', () => {
    const index = buildSearchIndex(list)
    expect(filterParticipants(index, 'NGUYEN', null).map((x) => x.id)).toEqual(['1'])
    expect(filterParticipants(index, 'do chi', null).map((x) => x.id)).toEqual(['3'])
    expect(filterParticipants(index, '', 'IT').map((x) => x.id)).toEqual(['1', '3'])
    expect(filterParticipants(index, 'an e2', null)).toEqual([])
  })

  it('sorts by name and by employee ID (numeric-aware, missing last)', () => {
    expect(sortParticipants(list, { key: 'name', dir: 'asc' }).map((x) => x.id)).toEqual(['2', '3', '1'])
    expect(sortParticipants(list, { key: 'employeeId', dir: 'asc' }).map((x) => x.id)).toEqual(['1', '3', '2'])
    expect(sortParticipants(list, { key: 'employeeId', dir: 'desc' }).map((x) => x.id)).toEqual(['3', '1', '2'])
    expect(sortParticipants(list, null)).toBe(list)
  })

  it('cycles sort and clamps pages', () => {
    expect(nextSort(null, 'name')).toEqual({ key: 'name', dir: 'asc' })
    expect(nextSort({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' })
    expect(nextSort({ key: 'name', dir: 'desc' }, 'name')).toBeNull()
    expect(pageBounds(120, 9, 50)).toEqual({ page: 2, pageCount: 3, start: 100, end: 120 })
    expect(pageBounds(0, 0, 50)).toEqual({ page: 0, pageCount: 1, start: 0, end: 0 })
  })

  it('filters 10,000 participants quickly', () => {
    const big = Array.from({ length: 10_000 }, (_, i) => p(String(i), `Nguyễn Văn ${i}`, `E${i}`, i % 2 ? 'IT' : 'HR'))
    const index = buildSearchIndex(big)
    const t0 = performance.now()
    const out = filterParticipants(index, 'van 99', 'IT')
    expect(out.length).toBeGreaterThan(0)
    expect(performance.now() - t0).toBeLessThan(200)
  })
})
