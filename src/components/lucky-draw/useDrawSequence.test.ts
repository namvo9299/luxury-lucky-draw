import { act, renderHook } from '@testing-library/react'
import type { WinnerRecord } from '@/types'
import { drawSequenceReducer, getDrawTiming, initialDrawSequence, latestBatchOf } from './drawSequence'
import { clampBatchSize } from './drawUiStore'
import { useDrawSequence } from './useDrawSequence'

function rec(sequence: number, batchId = 'b1', prizeId = 'p1'): WinnerRecord {
  return {
    id: `w${sequence}`,
    prizeId,
    prizeName: prizeId,
    participantId: `emp:${sequence}`,
    snapshot: { fullName: `Winner ${sequence}` },
    batchId,
    sequence,
    drawnAt: '2026-01-01T00:00:00.000Z',
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useDrawSequence', () => {
  it('batch of 1 (normal): spin 4.5 s → reveal → confirmed, stays', () => {
    const { result } = renderHook(() => useDrawSequence({ revealSpeed: 'normal' }))
    act(() => result.current.start([rec(1)]))
    expect(result.current.state.phase).toBe('spinning')
    expect(result.current.animating).toBe(true)

    act(() => vi.advanceTimersByTime(4499))
    expect(result.current.state.phase).toBe('spinning')
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.state.phase).toBe('revealing')
    expect(result.current.state.index).toBe(0)

    act(() => vi.advanceTimersByTime(getDrawTiming('normal').revealMs))
    expect(result.current.state.phase).toBe('confirmed')
    expect(result.current.animating).toBe(false)
    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current.state.phase).toBe('confirmed')
    expect(result.current.state.records.map((r) => r.id)).toEqual(['w1'])
  })

  it('batch of 3 (normal): reveals each winner for 2.2 s, then summary', () => {
    const { result } = renderHook(() => useDrawSequence({ revealSpeed: 'normal' }))
    act(() => result.current.start([rec(1), rec(2), rec(3)]))
    act(() => vi.advanceTimersByTime(4500))
    expect(result.current.state).toMatchObject({ phase: 'revealing', index: 0 })
    act(() => vi.advanceTimersByTime(2200))
    expect(result.current.state).toMatchObject({ phase: 'revealing', index: 1 })
    act(() => vi.advanceTimersByTime(2199))
    expect(result.current.state.index).toBe(1)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.state).toMatchObject({ phase: 'revealing', index: 2 })
    act(() => vi.advanceTimersByTime(2200))
    expect(result.current.state).toMatchObject({ phase: 'summary', index: 2 })
  })

  it('fast mode shows each winner for 0.9 s; the spin takes the chosen time', () => {
    const { result } = renderHook(() => useDrawSequence({ revealSpeed: 'fast', spinSeconds: 12 }))
    act(() => result.current.start([rec(1), rec(2)]))
    act(() => vi.advanceTimersByTime(11_999))
    expect(result.current.state.phase).toBe('spinning')
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.state).toMatchObject({ phase: 'revealing', index: 0 })
    act(() => vi.advanceTimersByTime(900))
    expect(result.current.state).toMatchObject({ phase: 'revealing', index: 1 })
    act(() => vi.advanceTimersByTime(900))
    expect(result.current.state.phase).toBe('summary')
  })

  it('reduced motion spins for 0.6 s', () => {
    const { result } = renderHook(() => useDrawSequence({ revealSpeed: 'normal', reducedMotion: true }))
    act(() => result.current.start([rec(1)]))
    act(() => vi.advanceTimersByTime(600))
    expect(result.current.state.phase).toBe('revealing')
  })

  it('skip jumps to the end state and cancels pending timers', () => {
    const { result } = renderHook(() => useDrawSequence({ revealSpeed: 'normal' }))
    act(() => result.current.start([rec(1), rec(2), rec(3)]))
    act(() => vi.advanceTimersByTime(1000))
    act(() => result.current.skip())
    expect(result.current.state).toMatchObject({ phase: 'summary', index: 2, skipped: true })
    act(() => vi.advanceTimersByTime(20_000))
    expect(result.current.state.phase).toBe('summary')

    act(() => result.current.start([rec(4, 'b2')]))
    act(() => result.current.skip())
    expect(result.current.state).toMatchObject({ phase: 'confirmed', index: 0 })
  })

  it('keeps the timing captured at start when the spin time changes mid-spin', () => {
    let spinSeconds = 4.5
    const { result, rerender } = renderHook(() => useDrawSequence({ revealSpeed: 'normal', spinSeconds }))
    act(() => result.current.start([rec(1)]))
    spinSeconds = 2
    rerender()
    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.state.phase).toBe('spinning')
    act(() => vi.advanceTimersByTime(2500))
    expect(result.current.state.phase).toBe('revealing')
  })
})

describe('drawSequenceReducer', () => {
  it('ignores empty starts, stale advances and skip when idle', () => {
    const timing = getDrawTiming('normal')
    expect(drawSequenceReducer(initialDrawSequence, { type: 'start', records: [], timing })).toBe(initialDrawSequence)
    expect(drawSequenceReducer(initialDrawSequence, { type: 'skip' })).toBe(initialDrawSequence)
    const s = drawSequenceReducer(initialDrawSequence, { type: 'start', records: [rec(1)], timing })
    expect(drawSequenceReducer(s, { type: 'advance', runId: s.runId - 1 })).toBe(s)
  })
})

describe('helpers', () => {
  it('latestBatchOf returns the last batch of a prize in sequence order', () => {
    const winners = [rec(1, 'a'), rec(3, 'b'), rec(2, 'b'), rec(4, 'c', 'p2')]
    expect(latestBatchOf(winners, 'p1').map((w) => w.sequence)).toEqual([2, 3])
    expect(latestBatchOf(winners, 'p2').map((w) => w.sequence)).toEqual([4])
    expect(latestBatchOf(winners, 'p3')).toEqual([])
    expect(latestBatchOf(winners, undefined)).toEqual([])
  })

  it('clampBatchSize keeps 1..remaining', () => {
    expect(clampBatchSize(5, 3)).toBe(3)
    expect(clampBatchSize(0, 3)).toBe(1)
    expect(clampBatchSize(2, 0)).toBe(1)
    expect(clampBatchSize(2, 10)).toBe(2)
  })
})
