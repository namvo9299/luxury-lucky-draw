// Why the Draw button is unavailable, and draw error messages (pure helpers).
import type { TFunction } from '@/i18n'
import type { DrawActionError } from '@/store/eventStore'
import type { Prize, PrizeProgress } from '@/types'

export type DrawBlock =
  | { reason: 'noPrize' }
  | { reason: 'prizeDisabled' }
  | { reason: 'prizeComplete' }
  | { reason: 'noEligible' }
  | { reason: 'insufficient'; available: number; count: number }

export interface DrawAvailabilityInput {
  prize: Prize | undefined
  progress: PrizeProgress | undefined
  eligible: number
  /** Winners the next draw would request (already clamped to remaining). */
  count: number
}

/** Null when a draw of `count` winners is possible now. */
export function drawBlockOf({ prize, progress, eligible, count }: DrawAvailabilityInput): DrawBlock | null {
  if (!prize || !progress) return { reason: 'noPrize' }
  if (!prize.enabled) return { reason: 'prizeDisabled' }
  if (progress.remaining <= 0) return { reason: 'prizeComplete' }
  if (eligible <= 0) return { reason: 'noEligible' }
  if (eligible < count) return { reason: 'insufficient', available: eligible, count }
  return null
}

export function drawBlockMessage(t: TFunction<'draw'>, block: DrawBlock): string {
  switch (block.reason) {
    case 'noPrize':
      return t('reasonNoPrize')
    case 'prizeDisabled':
      return t('reasonPrizeDisabled')
    case 'prizeComplete':
      return t('reasonPrizeComplete')
    case 'noEligible':
      return t('reasonNoEligible')
    case 'insufficient':
      return t('reasonInsufficient', { count: block.available, winners: block.count })
  }
}

export function drawErrorMessage(t: TFunction<'draw'>, error: DrawActionError): string {
  switch (error.code) {
    case 'PRIZE_NOT_FOUND':
      return t('errPrizeNotFound')
    case 'PRIZE_DISABLED':
      return t('errPrizeDisabled')
    case 'PRIZE_COMPLETE':
      return t('errPrizeComplete')
    case 'NO_ELIGIBLE':
      return t('errNoEligible')
    case 'INSUFFICIENT_ELIGIBLE':
      return t('errInsufficient', { count: error.available })
    case 'EXCEEDS_REMAINING':
      return t('errExceedsRemaining', { count: error.remaining })
    case 'INVALID_COUNT':
      return t('errInvalidCount')
    case 'DRAW_IN_PROGRESS':
      return t('errInProgress')
    case 'STATE_CHANGED':
      return t('errStateChanged')
    default:
      return t('errDrawFailed')
  }
}
