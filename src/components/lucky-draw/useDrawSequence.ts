import { useCallback, useEffect, useReducer } from 'react'
import type { RevealSpeed, WinnerRecord } from '@/types'
import {
  drawSequenceReducer,
  getDrawTiming,
  initialDrawSequence,
  isAnimatingPhase,
  phaseDelay,
  type DrawSequenceState,
  type DrawTiming,
} from './drawSequence'

export interface UseDrawSequenceOptions {
  revealSpeed: RevealSpeed
  spinSeconds?: number
  reducedMotion?: boolean
}

export interface DrawSequenceControls {
  state: DrawSequenceState
  /** Timing a start() would use now. */
  timing: DrawTiming
  animating: boolean
  /** Starts revealing records already committed by store.draw(). */
  start: (records: readonly WinnerRecord[]) => void
  skip: () => void
  reset: () => void
}

/** Drives the reveal state machine with timers (timing frozen at start). */
export function useDrawSequence({ revealSpeed, spinSeconds, reducedMotion = false }: UseDrawSequenceOptions): DrawSequenceControls {
  const [state, dispatch] = useReducer(drawSequenceReducer, initialDrawSequence)
  const timing = getDrawTiming(revealSpeed, reducedMotion, spinSeconds)
  const delay = phaseDelay(state)
  const { runId, phase, index } = state

  useEffect(() => {
    if (delay === null) return
    const id = setTimeout(() => dispatch({ type: 'advance', runId }), delay)
    return () => clearTimeout(id)
  }, [delay, runId, phase, index])

  const { spinMs, revealMs, holdMs } = timing
  const start = useCallback(
    (records: readonly WinnerRecord[]) => dispatch({ type: 'start', records, timing: { spinMs, revealMs, holdMs } }),
    [spinMs, revealMs, holdMs],
  )
  const skip = useCallback(() => dispatch({ type: 'skip' }), [])
  const reset = useCallback(() => dispatch({ type: 'reset' }), [])

  return { state, timing, animating: isAnimatingPhase(state.phase), start, skip, reset }
}
