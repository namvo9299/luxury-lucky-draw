// Derived data. Pure selectors take EventState (parameterized ones are curried);
// the `use*` hooks subscribe to the minimal slices and memoize, so derived arrays and
// objects keep their identity between renders (participants can number ~10k).
import { useMemo } from 'react'
import { getEligibleParticipants, getPrizeProgress } from '@/services/draw'
import type { EventState, ID, Prize, PrizeProgress, WinnerRecord } from '@/types'
import { useEventStore } from './eventStore'

export interface EventStats {
  participants: number
  prizes: number
  /** Sum of all prize quantities (disabled prizes included). */
  totalSlots: number
  /** Winner records drawn. */
  drawn: number
  /** Sum over prizes of quantity − drawn (never negative). */
  remaining: number
  /** Distinct participants with at least one win. */
  uniqueWinners: number
}

type PrizeSlice = Pick<EventState, 'prizes'>

/** Prizes in display order (new array). */
export function selectPrizesSorted(s: PrizeSlice): Prize[] {
  return [...s.prizes].sort((a, b) => a.order - b.order)
}

export function selectPrizeProgress(prizeId: ID) {
  return (s: EventState): PrizeProgress | undefined => getPrizeProgress(s, prizeId)
}

export function selectEligibleCount(prizeId: ID) {
  return (s: EventState): number => getEligibleParticipants(s, prizeId).length
}

export function selectCurrentPrize(s: Pick<EventState, 'prizes' | 'currentPrizeId'>): Prize | undefined {
  return s.currentPrizeId === undefined ? undefined : s.prizes.find((p) => p.id === s.currentPrizeId)
}

/** The current prize, or the one the stage starts with when none is chosen: the first that can still be drawn. */
export function selectStagePrize(s: EventState): Prize | undefined {
  const current = selectCurrentPrize(s)
  if (current) return current
  const prizes = selectPrizesSorted(s)
  return prizes.find((p) => p.enabled && (getPrizeProgress(s, p.id)?.remaining ?? 0) > 0) ?? prizes[0]
}

/** Distinct non-empty departments, sorted. */
export function selectDepartments(s: Pick<EventState, 'participants'>): string[] {
  const set = new Set<string>()
  for (const p of s.participants) if (p.department) set.add(p.department)
  return [...set].sort((a, b) => a.localeCompare(b))
}

/** Winner records grouped by prize id, each list ordered by sequence. */
export function selectWinnersByPrize(s: Pick<EventState, 'winners'>): Record<ID, WinnerRecord[]> {
  const out: Record<ID, WinnerRecord[]> = {}
  for (const w of s.winners) (out[w.prizeId] ??= []).push(w)
  for (const list of Object.values(out)) list.sort((a, b) => a.sequence - b.sequence)
  return out
}

export function selectStats(s: Pick<EventState, 'participants' | 'prizes' | 'winners'>): EventStats {
  const drawnByPrize = new Map<ID, number>()
  const winnerIds = new Set<ID>()
  for (const w of s.winners) {
    drawnByPrize.set(w.prizeId, (drawnByPrize.get(w.prizeId) ?? 0) + 1)
    winnerIds.add(w.participantId)
  }
  let totalSlots = 0
  let remaining = 0
  for (const p of s.prizes) {
    totalSlots += p.quantity
    remaining += Math.max(0, p.quantity - (drawnByPrize.get(p.id) ?? 0))
  }
  return {
    participants: s.participants.length,
    prizes: s.prizes.length,
    totalSlots,
    drawn: s.winners.length,
    remaining,
    uniqueWinners: winnerIds.size,
  }
}

// ---------------------------------------------------------------- hooks

function useSlice<K extends keyof EventState>(key: K): EventState[K] {
  return useEventStore((s) => s.data[key])
}

export function usePrizesSorted(): Prize[] {
  const prizes = useSlice('prizes')
  return useMemo(() => selectPrizesSorted({ prizes }), [prizes])
}

// Progress and eligibility go through the services with the full state, so they stay
// correct if those rules ever read more fields; recomputed only when data changes.
export function usePrizeProgress(prizeId: ID | undefined): PrizeProgress | undefined {
  const data = useEventStore((s) => s.data)
  return useMemo(() => (prizeId === undefined ? undefined : getPrizeProgress(data, prizeId)), [data, prizeId])
}

export function useEligibleCount(prizeId: ID | undefined): number {
  const data = useEventStore((s) => s.data)
  return useMemo(() => (prizeId === undefined ? 0 : getEligibleParticipants(data, prizeId).length), [data, prizeId])
}

export function useCurrentPrize(): Prize | undefined {
  // Returns an element of the stored array, so the identity is stable.
  return useEventStore((s) => selectCurrentPrize(s.data))
}

export function useStagePrize(): Prize | undefined {
  return useEventStore((s) => selectStagePrize(s.data))
}

export function useDepartments(): string[] {
  const participants = useSlice('participants')
  return useMemo(() => selectDepartments({ participants }), [participants])
}

export function useWinnersByPrize(): Record<ID, WinnerRecord[]> {
  const winners = useSlice('winners')
  return useMemo(() => selectWinnersByPrize({ winners }), [winners])
}

export function useStats(): EventStats {
  const participants = useSlice('participants')
  const prizes = useSlice('prizes')
  const winners = useSlice('winners')
  return useMemo(() => selectStats({ participants, prizes, winners }), [participants, prizes, winners])
}
