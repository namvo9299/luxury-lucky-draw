// Eligibility rules (SPEC §5). Everything is derived from `winners`, so undo/reset
// restore eligibility automatically.
import type { EventState, ID, IneligibilityReason, Participant, Prize, PrizeProgress, PrizeStatus } from '@/types'

export function findPrize(state: EventState, prizeId: ID): Prize | undefined {
  return state.prizes.find((p) => p.id === prizeId)
}

export function countDrawn(state: EventState, prizeId: ID): number {
  let n = 0
  for (const w of state.winners) if (w.prizeId === prizeId) n++
  return n
}

export function prizeStatusOf(prize: Prize, drawn: number): PrizeStatus {
  if (!prize.enabled) return 'disabled'
  if (drawn >= prize.quantity) return 'complete'
  return drawn > 0 ? 'in-progress' : 'not-started'
}

/** Progress of a prize; undefined when the prize does not exist. */
export function getPrizeProgress(state: EventState, prizeId: ID): PrizeProgress | undefined {
  const prize = findPrize(state, prizeId)
  if (!prize) return undefined
  const drawn = countDrawn(state, prizeId)
  return { drawn, remaining: Math.max(0, prize.quantity - drawn), status: prizeStatusOf(prize, drawn) }
}

/**
 * Participants who may win `prizeId` now, in master-list order.
 * Empty when the prize is missing, disabled or has nothing remaining.
 */
export function getEligibleParticipants(state: EventState, prizeId: ID): Participant[] {
  const prize = findPrize(state, prizeId)
  if (!prize || !prize.enabled) return []
  const drawn = countDrawn(state, prizeId)
  if (prize.quantity - drawn <= 0) return []

  const excluded = new Set<ID>()
  for (const w of state.winners) {
    if (prize.eligibility === 'exclude-previous' || w.prizeId === prizeId) excluded.add(w.participantId)
  }
  return state.participants.filter((p) => !excluded.has(p.id))
}

/** SPEC name. */
export const getEligible = getEligibleParticipants

/** Why `participantId` cannot win `prizeId` right now; null when eligible. */
export function explainIneligibility(state: EventState, prizeId: ID, participantId: ID): IneligibilityReason | null {
  const prize = findPrize(state, prizeId)
  if (!prize) return 'PRIZE_NOT_FOUND'
  if (!prize.enabled) return 'PRIZE_DISABLED'
  if (prize.quantity - countDrawn(state, prizeId) <= 0) return 'PRIZE_COMPLETE'
  if (!state.participants.some((p) => p.id === participantId)) return 'PARTICIPANT_NOT_FOUND'
  const wins = state.winners.filter((w) => w.participantId === participantId)
  if (wins.some((w) => w.prizeId === prizeId)) return 'ALREADY_WON_THIS_PRIZE'
  if (prize.eligibility === 'exclude-previous' && wins.length > 0) return 'ALREADY_WON_OTHER_PRIZE'
  return null
}
