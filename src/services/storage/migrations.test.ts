import { CURRENT_SCHEMA_VERSION, DEFAULT_EVENT_INFO, DEFAULT_PREFS, createEmptyState } from '@/constants'
import { commitDraw } from '@/services/draw/engine'
import { makePrize, makeState, pid } from '@/tests/fixtures'
import { migrate } from './migrations'

const NOW = '2026-03-03T00:00:00.000Z'

function populated() {
  const s = makeState(4, [makePrize('A', 2, 'allow-previous', { imageId: 'img:1', value: '$1' })])
  const r = commitDraw(s, { batchId: 'b1', prizeId: 'A', participantIds: [pid(1), pid(2)] }, NOW)
  if (!r.ok) throw new Error(r.error.code)
  return { ...r.value, currentPrizeId: 'A' }
}

describe('migrate', () => {
  it('passes a valid v1 state through unchanged (JSON round trip)', () => {
    const s = populated()
    const r = migrate(JSON.parse(JSON.stringify(s)), NOW)
    expect(r).toEqual({ ok: true, value: s })
  })

  it('passes an empty state', () => {
    expect(migrate(createEmptyState(), NOW)).toEqual({ ok: true, value: createEmptyState() })
  })

  it('fills missing optional fields with defaults', () => {
    const r = migrate(
      {
        schemaVersion: 1,
        participants: [{ id: 'gen:1', fullName: 'A' }],
        prizes: [{ id: 'p', name: 'P', quantity: 1, eligibility: 'allow-previous' }],
        winners: [
          { id: 'w', prizeId: 'p', participantId: 'gen:1', snapshot: { fullName: 'A' }, batchId: 'b', sequence: 4, drawnAt: NOW },
        ],
        prefs: { lang: 'xx', volume: 5 },
        currentPrizeId: 'missing',
      },
      NOW,
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const s = r.value
    expect(s.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(s.event).toEqual(DEFAULT_EVENT_INFO)
    expect(s.prefs).toEqual({ ...DEFAULT_PREFS, volume: 1 })
    expect(s.audit).toEqual([])
    expect(s.participants[0]).toEqual({ id: 'gen:1', fullName: 'A', extra: {}, createdAt: NOW })
    expect(s.prizes[0]).toEqual({
      id: 'p',
      name: 'P',
      description: '',
      quantity: 1,
      order: 0,
      enabled: true,
      eligibility: 'allow-previous',
      createdAt: NOW,
    })
    expect(s.winners[0]!.prizeName).toBe('P')
    expect(s.nextSequence).toBe(5) // repaired to max(sequence) + 1
    expect(s.currentPrizeId).toBeUndefined()
  })

  it('drops malformed audit entries and unknown top-level keys', () => {
    const r = migrate(
      {
        schemaVersion: 1,
        junk: 1,
        audit: [{ id: 'a', at: NOW, action: 'draw', detail: 'x' }, { id: 'b', at: NOW, action: 'hack' }, 7],
      },
      NOW,
    )
    expect(r.ok && r.value.audit).toEqual([{ id: 'a', at: NOW, action: 'draw', detail: 'x' }])
    expect(r.ok && 'junk' in r.value).toBe(false)
  })

  it.each([
    ['null', null],
    ['string', 'hello'],
    ['array', []],
    ['missing version', { participants: [] }],
    ['bad version', { schemaVersion: '1' }],
    ['zero version', { schemaVersion: 0 }],
    ['participants not array', { schemaVersion: 1, participants: {} }],
    ['participant without name', { schemaVersion: 1, participants: [{ id: 'x' }] }],
    ['participant bad email type', { schemaVersion: 1, participants: [{ id: 'x', fullName: 'X', email: 5 }] }],
    ['prize bad quantity', { schemaVersion: 1, prizes: [{ id: 'p', name: 'P', quantity: -1, eligibility: 'allow-previous' }] }],
    ['prize bad eligibility', { schemaVersion: 1, prizes: [{ id: 'p', name: 'P', quantity: 1, eligibility: 'any' }] }],
    ['winner without snapshot', { schemaVersion: 1, winners: [{ id: 'w', prizeId: 'p', participantId: 'x', batchId: 'b', sequence: 1, drawnAt: NOW }] }],
    ['duplicate participant ids', { schemaVersion: 1, participants: [{ id: 'x', fullName: 'A' }, { id: 'x', fullName: 'B' }] }],
    ['event not object', { schemaVersion: 1, event: 'x' }],
  ])('rejects garbage: %s', (_label, raw) => {
    const r = migrate(raw, NOW)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/^Invalid data: /)
  })

  it('rejects a future schema version with a clear message', () => {
    const r = migrate({ ...createEmptyState(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 }, NOW)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.error).toContain(`schema version ${CURRENT_SCHEMA_VERSION + 1}`)
      expect(r.error).toContain(`up to version ${CURRENT_SCHEMA_VERSION}`)
    }
  })

  it('does not mutate its input', () => {
    const raw = JSON.parse(JSON.stringify(populated())) as Record<string, unknown>
    const copy = JSON.stringify(raw)
    migrate(raw, NOW)
    expect(JSON.stringify(raw)).toBe(copy)
  })
})

describe('spin time, music and background', () => {
  const read = (prefs: object, event: object = {}) => {
    const r = migrate({ ...createEmptyState(), prefs, event }, NOW)
    if (!r.ok) throw new Error(r.error)
    return r.value
  }

  it('gives data saved before these settings the spin time it had', () => {
    expect(read({ revealSpeed: 'normal' }).prefs).toMatchObject({ spinSeconds: 4.5, musicOn: true })
    expect(read({ revealSpeed: 'fast' }).prefs.spinSeconds).toBe(2)
    expect(read({ revealSpeed: 'fast', spinSeconds: 20 }).prefs.spinSeconds).toBe(20)
    expect(read({ spinSeconds: 900, musicOn: false }).prefs).toMatchObject({ spinSeconds: 30, musicOn: false })
  })

  it('keeps the background and the music', () => {
    const files = { backgroundImageId: 'img:1', musicId: 'img:2', musicName: 'a.mp3' }
    expect(read({}, files).event).toMatchObject(files)
    expect(read({}, { backgroundImageId: 3 }).event).not.toHaveProperty('backgroundImageId')
  })
})
