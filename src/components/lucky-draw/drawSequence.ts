// Reveal sequence state machine (pure). It only *reveals* records already returned by
// store.draw(); it never chooses or changes winners.
//
//   idle → spinning → revealing(0) → confirmed                       (batch of 1)
//   idle → spinning → revealing(0) → … → revealing(n-1) → summary   (batch > 1)
//   skip(): spinning|revealing → confirmed|summary
import { DEFAULT_PREFS } from '@/constants'
import type { RevealSpeed, WinnerRecord } from '@/types'

export type DrawPhase = 'idle' | 'spinning' | 'revealing' | 'confirmed' | 'summary'

export interface DrawTiming {
  /** Wheel spin duration; it lands on the first winner exactly at the end. */
  spinMs: number
  /** Batch of 1: name reveal before the result counts as confirmed. */
  revealMs: number
  /** Batch > 1: how long each winner is held big before the next one. */
  holdMs: number
}

export interface DrawSequenceState {
  phase: DrawPhase
  records: readonly WinnerRecord[]
  /** Index of the winner being revealed (last index in end states). */
  index: number
  /** Increments on every start; stale timers are ignored. */
  runId: number
  /** True when the operator skipped the animation. */
  skipped: boolean
  timing: DrawTiming
}

export type DrawSequenceAction =
  | { type: 'start'; records: readonly WinnerRecord[]; timing: DrawTiming }
  | { type: 'advance'; runId: number }
  | { type: 'skip' }
  | { type: 'reset' }

export const REDUCED_SPIN_MS = 600

const TIMINGS: Record<RevealSpeed, Omit<DrawTiming, 'spinMs'>> = {
  normal: { revealMs: 1400, holdMs: 2200 },
  fast: { revealMs: 700, holdMs: 900 },
}

export function getDrawTiming(
  speed: RevealSpeed,
  reducedMotion = false,
  spinSeconds: number = DEFAULT_PREFS.spinSeconds,
): DrawTiming {
  const base = { ...(TIMINGS[speed] ?? TIMINGS.normal), spinMs: spinSeconds * 1000 }
  return reducedMotion ? { ...base, spinMs: REDUCED_SPIN_MS, revealMs: Math.min(base.revealMs, 300) } : base
}

export function endPhaseFor(count: number): 'confirmed' | 'summary' {
  return count > 1 ? 'summary' : 'confirmed'
}

export function isAnimatingPhase(phase: DrawPhase): boolean {
  return phase === 'spinning' || phase === 'revealing'
}

export const initialDrawSequence: DrawSequenceState = {
  phase: 'idle',
  records: [],
  index: 0,
  runId: 0,
  skipped: false,
  timing: getDrawTiming('normal'),
}

export function drawSequenceReducer(state: DrawSequenceState, action: DrawSequenceAction): DrawSequenceState {
  switch (action.type) {
    case 'start':
      if (action.records.length === 0) return state
      return {
        phase: 'spinning',
        records: action.records,
        index: 0,
        runId: state.runId + 1,
        skipped: false,
        timing: action.timing,
      }
    case 'advance': {
      if (action.runId !== state.runId) return state
      const last = state.records.length - 1
      if (state.phase === 'spinning') return { ...state, phase: 'revealing', index: 0 }
      if (state.phase === 'revealing') {
        if (state.records.length <= 1) return { ...state, phase: 'confirmed' }
        if (state.index < last) return { ...state, index: state.index + 1 }
        return { ...state, phase: 'summary', index: last }
      }
      return state
    }
    case 'skip':
      if (!isAnimatingPhase(state.phase)) return state
      return {
        ...state,
        phase: endPhaseFor(state.records.length),
        index: Math.max(0, state.records.length - 1),
        skipped: true,
      }
    case 'reset':
      return { ...initialDrawSequence, runId: state.runId, timing: state.timing }
  }
}

/** Milliseconds until the next automatic step, or null when the phase waits. */
export function phaseDelay(state: DrawSequenceState): number | null {
  if (state.phase === 'spinning') return state.timing.spinMs
  if (state.phase === 'revealing') return state.records.length > 1 ? state.timing.holdMs : state.timing.revealMs
  return null
}

/** Latest batch of a prize (records ordered by sequence); empty when none. */
export function latestBatchOf(winners: readonly WinnerRecord[], prizeId: string | undefined): WinnerRecord[] {
  if (prizeId === undefined) return []
  let latest: WinnerRecord | undefined
  for (const w of winners) if (w.prizeId === prizeId && (!latest || w.sequence > latest.sequence)) latest = w
  if (!latest) return []
  const batchId = latest.batchId
  return winners.filter((w) => w.batchId === batchId).sort((a, b) => a.sequence - b.sequence)
}
