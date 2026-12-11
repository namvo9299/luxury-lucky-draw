import { makePrize, makeState, pid, withWinners } from '@/tests/fixtures'
import type { EventState } from '@/types'
import { explainIneligibility, getEligible, getEligibleParticipants, getPrizeProgress } from './eligibility'

const ids = (s: EventState, prizeId: string) => getEligibleParticipants(s, prizeId).map((p) => p.id)
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => pid(from + i))

describe('getEligibleParticipants', () => {
  it('allow-previous: anyone not already a winner of this prize', () => {
    let s = makeState(5, [makePrize('A', 3, 'allow-previous'), makePrize('B', 3, 'allow-previous')])
    s = withWinners(s, 'B', [pid(1)])
    s = withWinners(s, 'A', [pid(2)])
    expect(ids(s, 'A')).toEqual([pid(1), pid(3), pid(4), pid(5)])
  })

  it('exclude-previous: only participants with no win at all', () => {
    let s = makeState(5, [makePrize('A', 3, 'exclude-previous'), makePrize('B', 3, 'allow-previous')])
    s = withWinners(s, 'B', [pid(1), pid(3)])
    expect(ids(s, 'A')).toEqual([pid(2), pid(4), pid(5)])
  })

  it('never lets the same participant win the same prize twice, even under allow', () => {
    let s = makeState(3, [makePrize('A', 3, 'allow-previous')])
    s = withWinners(s, 'A', [pid(2)])
    expect(ids(s, 'A')).not.toContain(pid(2))
    expect(explainIneligibility(s, 'A', pid(2))).toBe('ALREADY_WON_THIS_PRIZE')
  })

  it('spec example: Third(allow) → Second(exclude) → First(exclude) → Grand(allow)', () => {
    let s = makeState(10, [
      makePrize('third', 3, 'allow-previous'),
      makePrize('second', 2, 'exclude-previous'),
      makePrize('first', 1, 'exclude-previous'),
      makePrize('grand', 1, 'allow-previous'),
    ])
    expect(ids(s, 'third')).toEqual(range(1, 10))

    s = withWinners(s, 'third', [pid(1), pid(2), pid(3)])
    expect(ids(s, 'third')).toEqual([]) // complete
    expect(getPrizeProgress(s, 'third')).toEqual({ drawn: 3, remaining: 0, status: 'complete' })
    expect(ids(s, 'second')).toEqual(range(4, 10))
    expect(ids(s, 'grand')).toEqual(range(1, 10))

    s = withWinners(s, 'second', [pid(4), pid(5)])
    expect(ids(s, 'first')).toEqual(range(6, 10))
    expect(ids(s, 'grand')).toEqual(range(1, 10))

    s = withWinners(s, 'first', [pid(6)])
    expect(ids(s, 'first')).toEqual([])
    expect(ids(s, 'grand')).toEqual(range(1, 10))
    expect(explainIneligibility(s, 'grand', pid(1))).toBeNull()

    s = withWinners(s, 'grand', [pid(1)])
    expect(ids(s, 'grand')).toEqual([])
    expect(s.winners.filter((w) => w.participantId === pid(1)).map((w) => w.prizeId)).toEqual(['third', 'grand'])
  })

  it('participant with multiple wins is excluded from exclude-previous prizes and from each prize won', () => {
    let s = makeState(4, [
      makePrize('A', 2, 'allow-previous'),
      makePrize('B', 2, 'allow-previous'),
      makePrize('C', 2, 'allow-previous'),
      makePrize('X', 2, 'exclude-previous'),
    ])
    s = withWinners(s, 'A', [pid(1)])
    s = withWinners(s, 'B', [pid(1)])
    expect(ids(s, 'A')).not.toContain(pid(1))
    expect(ids(s, 'B')).not.toContain(pid(1))
    expect(ids(s, 'C')).toContain(pid(1))
    expect(ids(s, 'X')).not.toContain(pid(1))
    expect(explainIneligibility(s, 'X', pid(1))).toBe('ALREADY_WON_OTHER_PRIZE')
  })

  it('disabled prize has no eligible participants', () => {
    const s = makeState(3, [makePrize('A', 2, 'allow-previous', { enabled: false })])
    expect(ids(s, 'A')).toEqual([])
    expect(getPrizeProgress(s, 'A')?.status).toBe('disabled')
    expect(explainIneligibility(s, 'A', pid(1))).toBe('PRIZE_DISABLED')
  })

  it('complete prize has no eligible participants', () => {
    let s = makeState(3, [makePrize('A', 1, 'allow-previous')])
    s = withWinners(s, 'A', [pid(1)])
    expect(ids(s, 'A')).toEqual([])
    expect(explainIneligibility(s, 'A', pid(2))).toBe('PRIZE_COMPLETE')
  })

  it('empty participant list yields []', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous')])
    expect(ids(s, 'A')).toEqual([])
  })

  it('unknown prize yields [] and undefined progress', () => {
    const s = makeState(3)
    expect(ids(s, 'nope')).toEqual([])
    expect(getPrizeProgress(s, 'nope')).toBeUndefined()
    expect(explainIneligibility(s, 'nope', pid(1))).toBe('PRIZE_NOT_FOUND')
  })

  it('removed participants are not eligible', () => {
    const s = makeState(2, [makePrize('A', 1, 'allow-previous')])
    expect(explainIneligibility(s, 'A', 'emp:GONE')).toBe('PARTICIPANT_NOT_FOUND')
  })

  it('getEligible is the SPEC alias', () => {
    expect(getEligible).toBe(getEligibleParticipants)
  })
})

describe('getPrizeProgress', () => {
  it('derives drawn/remaining/status', () => {
    let s = makeState(5, [makePrize('A', 3, 'allow-previous')])
    expect(getPrizeProgress(s, 'A')).toEqual({ drawn: 0, remaining: 3, status: 'not-started' })
    s = withWinners(s, 'A', [pid(1)])
    expect(getPrizeProgress(s, 'A')).toEqual({ drawn: 1, remaining: 2, status: 'in-progress' })
    s = withWinners(s, 'A', [pid(2), pid(3)])
    expect(getPrizeProgress(s, 'A')).toEqual({ drawn: 3, remaining: 0, status: 'complete' })
  })

  it('disabled takes precedence over complete', () => {
    let s = makeState(2, [makePrize('A', 1, 'allow-previous')])
    s = withWinners(s, 'A', [pid(1)])
    s = { ...s, prizes: s.prizes.map((p) => ({ ...p, enabled: false })) }
    expect(getPrizeProgress(s, 'A')).toEqual({ drawn: 1, remaining: 0, status: 'disabled' })
  })
})
