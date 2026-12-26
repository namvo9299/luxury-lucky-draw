import { AUDIT_MAX_ENTRIES, DEFAULT_EVENT_INFO } from '@/constants'
import { deepFreeze, makeParticipant, makePrize, makeState, pid, T0 } from '@/tests/fixtures'
import { createSeededRng } from '@/tests/rng'
import type { CommandError, EventState, Result } from '@/types'
import { appendAudit } from './audit'
import {
  addParticipants,
  addPrize,
  newEvent,
  removeParticipant,
  removePrize,
  reorderPrizes,
  resetAllResults,
  resetPrize,
  setCurrentPrize,
  setPrizeEnabled,
  undoLastBatch,
  updateEventInfo,
  updateParticipant,
  updatePrefs,
  updatePrize,
} from './commands'
import { getEligibleParticipants, getPrizeProgress } from './eligibility'
import { commitDraw, planDraw } from './engine'

const NOW = '2026-02-02T12:00:00.000Z'

function draw(state: EventState, prizeId: string, count: number, seed = 1): EventState {
  const plan = planDraw(state, prizeId, count, createSeededRng(seed))
  if (!plan.ok) throw new Error(plan.error.code)
  const res = commitDraw(state, plan.value, NOW)
  if (!res.ok) throw new Error(res.error.code)
  return res.value
}

function unwrap<T>(r: Result<T, CommandError>): T {
  if (!r.ok) throw new Error(`unexpected error ${r.error.code}`)
  return r.value
}

const twoPrizes = () => makeState(10, [makePrize('A', 3, 'allow-previous'), makePrize('B', 3, 'exclude-previous')])

describe('undoLastBatch', () => {
  it('removes the batch with the highest sequence and restores eligibility and remaining', () => {
    let s = draw(twoPrizes(), 'A', 2, 1)
    const beforeB = s
    s = draw(s, 'B', 2, 2)
    const bWinners = s.winners.filter((w) => w.prizeId === 'B').map((w) => w.participantId)
    deepFreeze(s)

    const undone = unwrap(undoLastBatch(s, NOW))
    expect(undone.winners).toEqual(beforeB.winners)
    expect(getPrizeProgress(undone, 'B')).toEqual({ drawn: 0, remaining: 3, status: 'not-started' })
    const eligibleB = getEligibleParticipants(undone, 'B').map((p) => p.id)
    for (const id of bWinners) expect(eligibleB).toContain(id)
    expect(undone.audit.at(-1)).toMatchObject({ action: 'undo', at: NOW })
    expect(s.winners).toHaveLength(4)
  })

  it('undoes batches in reverse order until nothing is left', () => {
    let s = draw(twoPrizes(), 'A', 1, 1)
    s = draw(s, 'A', 2, 2)
    s = unwrap(undoLastBatch(s, NOW))
    expect(s.winners).toHaveLength(1)
    s = unwrap(undoLastBatch(s, NOW))
    expect(s.winners).toHaveLength(0)
    expect(undoLastBatch(s, NOW)).toEqual({ ok: false, error: { code: 'NOTHING_TO_UNDO' } })
  })

  it('does not roll back nextSequence (sequences are never reused)', () => {
    let s = draw(twoPrizes(), 'A', 2, 1)
    s = unwrap(undoLastBatch(s, NOW))
    s = draw(s, 'A', 1, 3)
    expect(s.winners[0]!.sequence).toBe(3)
  })
})

describe('resetPrize / resetAllResults', () => {
  it('resetPrize removes only that prize’s winners', () => {
    let s = draw(twoPrizes(), 'A', 2, 1)
    s = draw(s, 'B', 3, 2)
    const r = unwrap(resetPrize(s, 'B', NOW))
    expect(r.winners.every((w) => w.prizeId === 'A')).toBe(true)
    expect(r.winners).toHaveLength(2)
    expect(getPrizeProgress(r, 'B')?.remaining).toBe(3)
    expect(r.audit.at(-1)?.action).toBe('reset-prize')
    expect(resetPrize(s, 'X', NOW)).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId: 'X' } })
  })

  it('resetAllResults clears all winners, restarts sequence, keeps participants and prizes', () => {
    let s = draw(twoPrizes(), 'A', 2, 1)
    s = draw(s, 'B', 1, 2)
    const r = resetAllResults(s, NOW)
    expect(r.winners).toEqual([])
    expect(r.nextSequence).toBe(1)
    expect(r.participants).toBe(s.participants)
    expect(r.prizes).toBe(s.prizes)
    expect(r.audit.at(-1)?.action).toBe('reset-all')
  })
})

describe('newEvent', () => {
  const populated = () => {
    let s = draw(twoPrizes(), 'A', 2, 1)
    s = updatePrefs(s, { lang: 'vi', volume: 0.3 })
    s = updateEventInfo(s, { name: 'Gala 2026' })
    return unwrap(setCurrentPrize(s, 'A'))
  }

  it('keeps participants when asked; resets everything else except prefs', () => {
    const s = populated()
    const r = newEvent(s, { keepParticipants: true }, NOW)
    expect(r.participants).toEqual(s.participants)
    expect(r.prizes).toEqual([])
    expect(r.winners).toEqual([])
    expect(r.nextSequence).toBe(1)
    expect(r.currentPrizeId).toBeUndefined()
    expect(r.event).toEqual(DEFAULT_EVENT_INFO)
    expect(r.prefs).toEqual(s.prefs)
    expect(r.audit).toHaveLength(1)
    expect(r.audit[0]).toMatchObject({ action: 'new-event', at: NOW })
  })

  it('drops participants when not kept', () => {
    const r = newEvent(populated(), { keepParticipants: false }, NOW)
    expect(r.participants).toEqual([])
    expect(r.prefs.lang).toBe('vi')
  })
})

describe('participants', () => {
  it('addParticipants skips existing ids, existing employee ids, in-batch duplicates and blank names', () => {
    const s = deepFreeze(makeState(2))
    const res = addParticipants(
      s,
      [
        makeParticipant(1), // existing id
        makeParticipant(3),
        makeParticipant(3, { fullName: 'Dup in batch' }),
        makeParticipant(4, { id: 'gen:x', employeeId: ' e002 ' }), // employee id of #2, different spelling
        makeParticipant(5, { fullName: '   ' }),
        { id: 'gen:a', fullName: '  No Code  ', extra: {}, createdAt: T0 },
      ],
      NOW,
    )
    expect(res.added.map((p) => p.id)).toEqual([pid(3), 'gen:a'])
    expect(res.added[1]!.fullName).toBe('No Code')
    expect(res.skipped).toHaveLength(4)
    expect(res.state.participants).toHaveLength(4)
    expect(res.state.audit.at(-1)?.action).toBe('import-participants')
  })

  it('addParticipants returns the same state when nothing is added', () => {
    const s = makeState(2)
    const res = addParticipants(s, [makeParticipant(1)], NOW)
    expect(res.state).toBe(s)
    expect(res.added).toEqual([])
  })

  it('addParticipants gives a fresh id when an emp: id is taken by someone whose employeeId changed', () => {
    let s = makeState(1)
    s = unwrap(updateParticipant(s, pid(1), { employeeId: 'NEW1' }, NOW))
    const res = addParticipants(s, [makeParticipant(1, { fullName: 'Newcomer' })], NOW, 'participant-add')
    expect(res.added).toHaveLength(1)
    expect(res.added[0]!.id.startsWith('gen:')).toBe(true)
    expect(res.state.audit.at(-1)?.action).toBe('participant-add')
  })

  it('updateParticipant keeps the id stable when employeeId changes', () => {
    const s = deepFreeze(makeState(3))
    const r = unwrap(updateParticipant(s, pid(2), { employeeId: ' x900 ', fullName: ' Jane ', email: '' }, NOW))
    const p = r.participants.find((x) => x.id === pid(2))!
    expect(p).toMatchObject({ id: pid(2), employeeId: 'x900', fullName: 'Jane' })
    expect('email' in p).toBe(false)
    expect(r.audit.at(-1)?.action).toBe('participant-update')
  })

  it('updateParticipant rejects an employeeId used by another participant (normalized)', () => {
    const s = makeState(3)
    expect(updateParticipant(s, pid(2), { employeeId: ' e003' }, NOW)).toEqual({
      ok: false,
      error: { code: 'EMPLOYEE_ID_CONFLICT', employeeId: 'e003', conflictingParticipantId: pid(3) },
    })
    // keeping one's own employee id is fine
    expect(updateParticipant(s, pid(2), { employeeId: 'e002' }, NOW).ok).toBe(true)
  })

  it('updateParticipant rejects blank names and unknown ids', () => {
    const s = makeState(1)
    expect(updateParticipant(s, pid(1), { fullName: ' ' }, NOW)).toEqual({ ok: false, error: { code: 'INVALID_NAME' } })
    expect(updateParticipant(s, 'nope', {}, NOW)).toEqual({ ok: false, error: { code: 'PARTICIPANT_NOT_FOUND', participantId: 'nope' } })
  })

  it('removeParticipant keeps their winner records', () => {
    let s = makeState(1, [makePrize('A', 1, 'allow-previous')])
    s = draw(s, 'A', 1)
    const r = unwrap(removeParticipant(s, pid(1), NOW))
    expect(r.participants).toEqual([])
    expect(r.winners).toEqual(s.winners)
    expect(r.audit.at(-1)?.action).toBe('participant-delete')
    expect(removeParticipant(r, pid(1), NOW).ok).toBe(false)
  })
})

describe('prizes', () => {
  it('addPrize validates and appends at the end of the order', () => {
    const s = deepFreeze(makeState(0, [makePrize('A', 1, 'allow-previous'), makePrize('B', 1, 'allow-previous')]))
    const { state, prize } = unwrap(addPrize(s, { name: ' Car ', quantity: 2, eligibility: 'exclude-previous', value: '' }, NOW))
    expect(prize).toMatchObject({ name: 'Car', quantity: 2, order: 2, enabled: true, description: '', createdAt: NOW })
    expect('value' in prize).toBe(false)
    expect(state.prizes).toHaveLength(3)
    expect(state.audit.at(-1)?.action).toBe('prize-add')
    expect(addPrize(s, { name: '', quantity: 1, eligibility: 'allow-previous' }, NOW)).toEqual({ ok: false, error: { code: 'INVALID_NAME' } })
    for (const quantity of [0, -1, 1.5]) {
      expect(addPrize(s, { name: 'X', quantity, eligibility: 'allow-previous' }, NOW)).toEqual({ ok: false, error: { code: 'INVALID_QUANTITY' } })
    }
  })

  it('updatePrize rejects quantity below drawn but accepts equal', () => {
    const s = draw(makeState(10, [makePrize('A', 5, 'allow-previous')]), 'A', 3)
    expect(updatePrize(s, 'A', { quantity: 2 }, NOW)).toEqual({ ok: false, error: { code: 'QUANTITY_BELOW_DRAWN', drawn: 3 } })
    const r = unwrap(updatePrize(s, 'A', { quantity: 3, name: 'Renamed' }, NOW))
    expect(getPrizeProgress(r, 'A')).toEqual({ drawn: 3, remaining: 0, status: 'complete' })
    expect(r.winners.every((w) => w.prizeName === 'A')).toBe(true) // snapshot kept
    expect(updatePrize(s, 'X', {}, NOW)).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId: 'X' } })
  })

  it('updatePrize can clear optional fields', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous', { imageId: 'img:1', value: '$100' })])
    const r = unwrap(updatePrize(s, 'A', { imageId: undefined, value: '' }, NOW))
    expect('imageId' in r.prizes[0]!).toBe(false)
    expect('value' in r.prizes[0]!).toBe(false)
  })

  it('removePrize removes its winners, renumbers order, clears current prize, audits', () => {
    let s = makeState(10, [makePrize('A', 2, 'allow-previous'), makePrize('B', 2, 'allow-previous'), makePrize('C', 2, 'allow-previous')])
    s = draw(s, 'A', 2)
    s = draw(s, 'B', 1)
    s = unwrap(setCurrentPrize(s, 'A'))
    const r = unwrap(removePrize(s, 'A', NOW))
    expect(r.prizes.map((p) => [p.id, p.order])).toEqual([['B', 0], ['C', 1]])
    expect(r.winners.every((w) => w.prizeId === 'B')).toBe(true)
    expect(r.currentPrizeId).toBeUndefined()
    expect(r.audit.at(-1)).toMatchObject({ action: 'prize-delete' })
    expect(r.audit.at(-1)!.detail).toContain('2 winner')
  })

  it('reorderPrizes applies a permutation and rejects anything else', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous'), makePrize('B', 1, 'allow-previous'), makePrize('C', 1, 'allow-previous')])
    const r = unwrap(reorderPrizes(s, ['C', 'A', 'B']))
    expect(r.prizes.map((p) => [p.id, p.order])).toEqual([['C', 0], ['A', 1], ['B', 2]])
    for (const bad of [['A', 'B'], ['A', 'B', 'B'], ['A', 'B', 'X'], ['A', 'B', 'C', 'C']]) {
      expect(reorderPrizes(s, bad)).toEqual({ ok: false, error: { code: 'INVALID_ORDER' } })
    }
  })

  it('setPrizeEnabled toggles and audits; no-op keeps the same state', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous')])
    const r = unwrap(setPrizeEnabled(s, 'A', false, NOW))
    expect(r.prizes[0]!.enabled).toBe(false)
    expect(r.audit.at(-1)?.action).toBe('prize-update')
    expect(unwrap(setPrizeEnabled(s, 'A', true, NOW))).toBe(s)
    expect(setPrizeEnabled(s, 'X', true, NOW).ok).toBe(false)
  })

  it('setCurrentPrize sets, clears and validates', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous')])
    const set = unwrap(setCurrentPrize(s, 'A'))
    expect(set.currentPrizeId).toBe('A')
    expect('currentPrizeId' in unwrap(setCurrentPrize(set, undefined))).toBe(false)
    expect(setCurrentPrize(s, 'X')).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND', prizeId: 'X' } })
  })
})

describe('event info & prefs', () => {
  it('updateEventInfo merges, ignores undefined values, can remove the logo', () => {
    const s = makeState(0)
    const r = updateEventInfo(s, { name: 'Gala', logoImageId: 'img:1' })
    expect(r.event).toMatchObject({ name: 'Gala', logoImageId: 'img:1', subtitle: '' })
    const r2 = updateEventInfo(r, { logoImageId: undefined, subtitle: undefined })
    expect('logoImageId' in r2.event).toBe(false)
    expect(r2.event.subtitle).toBe('')
  })

  it('updatePrefs clamps the spin time', () => {
    const s = makeState(0)
    expect(updatePrefs(s, { spinSeconds: 12 }).prefs.spinSeconds).toBe(12)
    expect(updatePrefs(s, { spinSeconds: 0 }).prefs.spinSeconds).toBe(2)
    expect(updatePrefs(s, { spinSeconds: 500 }).prefs.spinSeconds).toBe(30)
    expect(updatePrefs(s, { spinSeconds: NaN }).prefs.spinSeconds).toBe(4.5)
  })

  it('updatePrefs clamps volume', () => {
    const s = makeState(0)
    expect(updatePrefs(s, { volume: 2 }).prefs.volume).toBe(1)
    expect(updatePrefs(s, { volume: -1 }).prefs.volume).toBe(0)
    expect(updatePrefs(s, { volume: NaN }).prefs.volume).toBe(0.7)
    expect(updatePrefs(s, { soundOn: false, revealSpeed: 'fast' }).prefs).toMatchObject({ soundOn: false, revealSpeed: 'fast', lang: 'en' })
  })
})

describe('appendAudit', () => {
  it(`caps the log at ${AUDIT_MAX_ENTRIES} entries, dropping the oldest`, () => {
    let s = makeState(0)
    for (let i = 0; i < AUDIT_MAX_ENTRIES + 5; i++) s = appendAudit(s, 'draw', `#${i}`, NOW)
    expect(s.audit).toHaveLength(AUDIT_MAX_ENTRIES)
    expect(s.audit[0]!.detail).toBe('#5')
    expect(s.audit.at(-1)!.detail).toBe(`#${AUDIT_MAX_ENTRIES + 4}`)
  })
})
