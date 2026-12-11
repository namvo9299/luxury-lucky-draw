import { deepFreeze, makePrize, makeState, pid, T0, withWinners } from '@/tests/fixtures'
import { createSeededRng } from '@/tests/rng'
import type { DrawPlan, EventState } from '@/types'
import { getEligibleParticipants } from './eligibility'
import { commitDraw, planDraw } from './engine'

const T1 = '2026-01-01T10:00:00.000Z'

function drawOk(state: EventState, prizeId: string, count: number, seed: number, now = T1): EventState {
  const plan = planDraw(state, prizeId, count, createSeededRng(seed))
  if (!plan.ok) throw new Error(`plan failed: ${plan.error.code}`)
  const res = commitDraw(state, plan.value, now)
  if (!res.ok) throw new Error(`commit failed: ${res.error.code}`)
  return res.value
}

describe('planDraw', () => {
  it('never duplicates, never picks ineligible, never exceeds remaining (many seeds)', () => {
    for (let seed = 0; seed < 300; seed++) {
      let s = makeState(12, [
        makePrize('A', 5, 'allow-previous'),
        makePrize('B', 4, 'exclude-previous'),
        makePrize('C', 6, 'allow-previous'),
      ])
      const rng = createSeededRng(seed)
      for (const [prizeId, count] of [['A', 3], ['B', 4], ['A', 2], ['C', 6]] as const) {
        const eligible = new Set(getEligibleParticipants(s, prizeId).map((p) => p.id))
        const plan = planDraw(s, prizeId, count, rng)
        expect(plan.ok).toBe(true)
        if (!plan.ok) return
        const picked = plan.value.participantIds
        expect(picked).toHaveLength(count)
        expect(new Set(picked).size).toBe(count)
        for (const id of picked) expect(eligible.has(id)).toBe(true)
        const res = commitDraw(s, plan.value, T1)
        expect(res.ok).toBe(true)
        if (!res.ok) return
        s = res.value
      }
      // invariants on the final state
      for (const prize of s.prizes) {
        const ws = s.winners.filter((w) => w.prizeId === prize.id)
        expect(ws.length).toBeLessThanOrEqual(prize.quantity)
        expect(new Set(ws.map((w) => w.participantId)).size).toBe(ws.length)
      }
      const bWinners = s.winners.filter((w) => w.prizeId === 'B').map((w) => w.participantId)
      const otherWinnersBeforeB = s.winners.filter((w) => w.prizeId === 'A' && w.sequence <= 3).map((w) => w.participantId)
      for (const id of bWinners) expect(otherWinnersBeforeB).not.toContain(id)
    }
  })

  it('is deterministic for a given seeded RNG and does not mutate state', () => {
    const s = deepFreeze(makeState(20, [makePrize('A', 5, 'allow-previous')]))
    const a = planDraw(s, 'A', 5, createSeededRng(1))
    const b = planDraw(s, 'A', 5, createSeededRng(1))
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(a.value.participantIds).toEqual(b.value.participantIds)
  })

  it('returns a unique batchId per plan', () => {
    const s = makeState(5, [makePrize('A', 5, 'allow-previous')])
    const a = planDraw(s, 'A', 1, createSeededRng(1))
    const b = planDraw(s, 'A', 1, createSeededRng(1))
    expect(a.ok && b.ok && a.value.batchId !== b.value.batchId).toBe(true)
  })

  it('PRIZE_NOT_FOUND / PRIZE_DISABLED / PRIZE_COMPLETE', () => {
    let s = makeState(3, [makePrize('A', 1, 'allow-previous'), makePrize('D', 1, 'allow-previous', { enabled: false })])
    const rng = createSeededRng(1)
    expect(planDraw(s, 'X', 1, rng)).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND' } })
    expect(planDraw(s, 'D', 1, rng)).toEqual({ ok: false, error: { code: 'PRIZE_DISABLED' } })
    s = withWinners(s, 'A', [pid(1)])
    expect(planDraw(s, 'A', 1, rng)).toEqual({ ok: false, error: { code: 'PRIZE_COMPLETE' } })
  })

  it.each([0, -1, 1.5, NaN])('INVALID_COUNT for count = %s', (count) => {
    const s = makeState(3, [makePrize('A', 2, 'allow-previous')])
    expect(planDraw(s, 'A', count, createSeededRng(1))).toEqual({ ok: false, error: { code: 'INVALID_COUNT' } })
  })

  it('EXCEEDS_REMAINING reports remaining', () => {
    let s = makeState(10, [makePrize('A', 5, 'allow-previous')])
    s = withWinners(s, 'A', [pid(1), pid(2)])
    expect(planDraw(s, 'A', 4, createSeededRng(1))).toEqual({ ok: false, error: { code: 'EXCEEDS_REMAINING', remaining: 3 } })
  })

  it('NO_ELIGIBLE when everybody has already won (exclude-previous)', () => {
    let s = makeState(2, [makePrize('A', 5, 'allow-previous'), makePrize('B', 2, 'exclude-previous')])
    s = withWinners(s, 'A', [pid(1), pid(2)])
    expect(planDraw(s, 'B', 1, createSeededRng(1))).toEqual({ ok: false, error: { code: 'NO_ELIGIBLE' } })
  })

  it('NO_ELIGIBLE with an empty participant list', () => {
    const s = makeState(0, [makePrize('A', 1, 'allow-previous')])
    expect(planDraw(s, 'A', 1, createSeededRng(1))).toEqual({ ok: false, error: { code: 'NO_ELIGIBLE' } })
  })

  it('INSUFFICIENT_ELIGIBLE reports available', () => {
    let s = makeState(5, [makePrize('A', 3, 'allow-previous'), makePrize('B', 5, 'exclude-previous')])
    s = withWinners(s, 'A', [pid(1), pid(2)])
    expect(planDraw(s, 'B', 4, createSeededRng(1))).toEqual({ ok: false, error: { code: 'INSUFFICIENT_ELIGIBLE', available: 3 } })
  })
})

describe('commitDraw', () => {
  it('appends records with snapshot fields, prizeName, sequence and one audit entry', () => {
    const s0 = deepFreeze(makeState(5, [makePrize('A', 3, 'allow-previous', { name: 'Gold Watch' })]))
    const plan: DrawPlan = { batchId: 'batch:1', prizeId: 'A', participantIds: [pid(2), pid(4)] }
    const res = commitDraw(s0, plan, T1)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const s1 = res.value
    expect(s1.winners).toHaveLength(2)
    expect(s1.winners[0]).toMatchObject({
      prizeId: 'A',
      prizeName: 'Gold Watch',
      participantId: pid(2),
      batchId: 'batch:1',
      sequence: 1,
      drawnAt: T1,
      snapshot: { employeeId: 'E002', fullName: 'Person 2', department: 'IT', email: 'p2@example.com' },
    })
    expect(s1.winners[1]).toMatchObject({ participantId: pid(4), sequence: 2 })
    expect(s1.winners[0]!.id).not.toBe(s1.winners[1]!.id)
    expect(s1.nextSequence).toBe(3)
    expect(s1.audit).toHaveLength(1)
    expect(s1.audit[0]).toMatchObject({ action: 'draw', at: T1 })
    expect(s1.audit[0]!.detail).toContain('Gold Watch')
    expect(s0.winners).toHaveLength(0)
  })

  it('snapshot omits absent optional fields', () => {
    const s = makeState(1, [makePrize('A', 1, 'allow-previous')])
    const p = { ...s.participants[0]! }
    delete p.email
    delete p.department
    const s2 = { ...s, participants: [p] }
    const res = commitDraw(s2, { batchId: 'b', prizeId: 'A', participantIds: [p.id] }, T1)
    expect(res.ok && res.value.winners[0]!.snapshot).toEqual({ fullName: 'Person 1', employeeId: 'E001' })
  })

  it('snapshot is frozen at commit time (later participant edits do not change it)', () => {
    let s = drawOk(makeState(3, [makePrize('A', 1, 'allow-previous')]), 'A', 1, 5)
    const winnerId = s.winners[0]!.participantId
    s = { ...s, participants: s.participants.map((p) => (p.id === winnerId ? { ...p, fullName: 'Renamed' } : p)) }
    expect(s.winners[0]!.snapshot.fullName).not.toBe('Renamed')
  })

  it('is idempotent on batchId: returns ok with the identical state object', () => {
    const s0 = makeState(5, [makePrize('A', 3, 'allow-previous')])
    const plan: DrawPlan = { batchId: 'batch:x', prizeId: 'A', participantIds: [pid(1)] }
    const r1 = commitDraw(s0, plan, T1)
    expect(r1.ok).toBe(true)
    if (!r1.ok) return
    const r2 = commitDraw(r1.value, plan, T1)
    expect(r2.ok).toBe(true)
    if (r2.ok) expect(r2.value).toBe(r1.value)
  })

  it('re-validation catches a participant who became ineligible between plan and commit', () => {
    let s = makeState(4, [makePrize('A', 2, 'allow-previous'), makePrize('B', 2, 'exclude-previous')])
    const plan: DrawPlan = { batchId: 'b1', prizeId: 'B', participantIds: [pid(1), pid(2)] }
    s = withWinners(s, 'A', [pid(2)]) // pid(2) wins another prize in the meantime
    expect(commitDraw(s, plan, T1)).toEqual({ ok: false, error: { code: 'INELIGIBLE_PARTICIPANT', participantId: pid(2) } })
  })

  it('re-validation rejects a participant removed between plan and commit', () => {
    let s = makeState(3, [makePrize('A', 2, 'allow-previous')])
    const plan: DrawPlan = { batchId: 'b1', prizeId: 'A', participantIds: [pid(3)] }
    s = { ...s, participants: s.participants.filter((p) => p.id !== pid(3)) }
    expect(commitDraw(s, plan, T1)).toEqual({ ok: false, error: { code: 'INELIGIBLE_PARTICIPANT', participantId: pid(3) } })
  })

  it('re-validation rejects when remaining shrank or the prize changed', () => {
    const base = makeState(5, [makePrize('A', 3, 'allow-previous')])
    const plan: DrawPlan = { batchId: 'b1', prizeId: 'A', participantIds: [pid(1), pid(2)] }
    expect(commitDraw(withWinners(base, 'A', [pid(3), pid(4)]), plan, T1)).toEqual({
      ok: false,
      error: { code: 'EXCEEDS_REMAINING', remaining: 1 },
    })
    const disabled = { ...base, prizes: base.prizes.map((p) => ({ ...p, enabled: false })) }
    expect(commitDraw(disabled, plan, T1)).toEqual({ ok: false, error: { code: 'PRIZE_DISABLED' } })
    expect(commitDraw({ ...base, prizes: [] }, plan, T1)).toEqual({ ok: false, error: { code: 'PRIZE_NOT_FOUND' } })
    expect(commitDraw(withWinners(base, 'A', [pid(3), pid(4), pid(5)]), plan, T1)).toEqual({
      ok: false,
      error: { code: 'PRIZE_COMPLETE' },
    })
  })

  it('rejects duplicates inside the batch and empty batches', () => {
    const s = makeState(5, [makePrize('A', 3, 'allow-previous')])
    expect(commitDraw(s, { batchId: 'b', prizeId: 'A', participantIds: [pid(1), pid(1)] }, T1)).toEqual({
      ok: false,
      error: { code: 'DUPLICATE_IN_BATCH' },
    })
    expect(commitDraw(s, { batchId: 'b', prizeId: 'A', participantIds: [] }, T1)).toEqual({
      ok: false,
      error: { code: 'INVALID_COUNT' },
    })
  })

  it('rejects re-drawing a participant who already won this prize', () => {
    const s = withWinners(makeState(5, [makePrize('A', 3, 'allow-previous')]), 'A', [pid(1)])
    expect(commitDraw(s, { batchId: 'b2', prizeId: 'A', participantIds: [pid(1)] }, T1)).toEqual({
      ok: false,
      error: { code: 'INELIGIBLE_PARTICIPANT', participantId: pid(1) },
    })
  })

  it('sequences are strictly increasing across batches', () => {
    let s = makeState(20, [makePrize('A', 5, 'allow-previous'), makePrize('B', 5, 'allow-previous')])
    s = drawOk(s, 'A', 2, 1)
    s = drawOk(s, 'B', 3, 2)
    s = drawOk(s, 'A', 3, 3)
    expect(s.winners.map((w) => w.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(s.nextSequence).toBe(9)
    expect(new Set(s.winners.map((w) => w.batchId)).size).toBe(3)
    expect(s.audit.map((a) => a.action)).toEqual(['draw', 'draw', 'draw'])
  })

  it('uses the given commit time', () => {
    const s = drawOk(makeState(3, [makePrize('A', 1, 'allow-previous')]), 'A', 1, 1, T0)
    expect(s.winners[0]!.drawnAt).toBe(T0)
  })
})
