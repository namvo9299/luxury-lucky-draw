import { makeParticipant, makePrize, makeState, pid, withWinners } from '@/tests/fixtures'
import {
  selectCurrentPrize,
  selectDepartments,
  selectEligibleCount,
  selectPrizeProgress,
  selectPrizesSorted,
  selectStagePrize,
  selectStats,
  selectWinnersByPrize,
} from './selectors'

function sample() {
  let s = makeState(6, [makePrize('a', 2, 'allow-previous'), makePrize('b', 3, 'exclude-previous')])
  s = { ...s, prizes: [{ ...s.prizes[0]!, order: 1 }, { ...s.prizes[1]!, order: 0 }] }
  s = withWinners(s, 'a', [pid(1), pid(2)])
  s = withWinners(s, 'b', [pid(1)])
  return s
}

describe('selectors', () => {
  it('sorts prizes by order without mutating', () => {
    const s = sample()
    expect(selectPrizesSorted(s).map((p) => p.id)).toEqual(['b', 'a'])
    expect(s.prizes.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('prize progress and eligible count', () => {
    const s = sample()
    expect(selectPrizeProgress('a')(s)).toEqual({ drawn: 2, remaining: 0, status: 'complete' })
    expect(selectPrizeProgress('zzz')(s)).toBeUndefined()
    expect(selectEligibleCount('b')(s)).toBe(4) // 6 minus pid(1), pid(2) (exclude-previous)
    expect(selectEligibleCount('a')(s)).toBe(0) // complete
  })

  it('current prize', () => {
    const s = sample()
    expect(selectCurrentPrize(s)).toBeUndefined()
    expect(selectCurrentPrize({ ...s, currentPrizeId: 'b' })?.id).toBe('b')
  })

  it('stage prize: the current one, else the first that can be drawn, else the first', () => {
    const s = sample() // display order b (2 of 3 left), a (complete)
    expect(selectStagePrize({ ...s, currentPrizeId: 'a' })?.id).toBe('a')
    expect(selectStagePrize(s)?.id).toBe('b')
    const reordered = { ...s, prizes: [{ ...s.prizes[0]!, order: 0 }, { ...s.prizes[1]!, order: 1 }] }
    expect(selectStagePrize(reordered)?.id).toBe('b')
    expect(selectStagePrize({ ...reordered, prizes: reordered.prizes.map((p) => ({ ...p, enabled: false })) })?.id).toBe('a')
    expect(selectStagePrize({ ...s, prizes: [] })).toBeUndefined()
  })

  it('departments are distinct and sorted', () => {
    const s = { ...sample(), participants: [makeParticipant(1, { department: 'QA' }), makeParticipant(2), makeParticipant(3, { department: undefined })] }
    expect(selectDepartments(s)).toEqual(['IT', 'QA'])
  })

  it('winners grouped by prize in sequence order', () => {
    const g = selectWinnersByPrize(sample())
    expect(Object.keys(g).sort()).toEqual(['a', 'b'])
    expect(g.a!.map((w) => w.sequence)).toEqual([1, 2])
  })

  it('stats', () => {
    expect(selectStats(sample())).toEqual({ participants: 6, prizes: 2, totalSlots: 5, drawn: 3, remaining: 2, uniqueWinners: 2 })
  })
})
