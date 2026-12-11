// Shared domain fixtures for tests.
import { createEmptyState } from '@/constants'
import type { EligibilityRule, EventState, Participant, Prize } from '@/types'

export const T0 = '2026-01-01T00:00:00.000Z'

export function makeParticipant(n: number, overrides: Partial<Participant> = {}): Participant {
  const employeeId = `E${String(n).padStart(3, '0')}`
  return {
    id: `emp:${employeeId}`,
    employeeId,
    fullName: `Person ${n}`,
    department: n % 2 === 0 ? 'IT' : 'HR',
    email: `p${n}@example.com`,
    extra: {},
    createdAt: T0,
    ...overrides,
  }
}

export function makePrize(id: string, quantity: number, eligibility: EligibilityRule, overrides: Partial<Prize> = {}): Prize {
  return {
    id,
    name: id,
    description: '',
    quantity,
    order: 0,
    enabled: true,
    eligibility,
    createdAt: T0,
    ...overrides,
  }
}

export function makeState(participantCount: number, prizes: Prize[] = []): EventState {
  const s = createEmptyState()
  return {
    ...s,
    participants: Array.from({ length: participantCount }, (_, i) => makeParticipant(i + 1)),
    prizes: prizes.map((p, i) => ({ ...p, order: i })),
  }
}

/**
 * Appends winner records directly (bypassing the engine) as one batch.
 * Useful for testing eligibility in isolation.
 */
export function withWinners(state: EventState, prizeId: string, participantIds: string[], batchId = `batch:${state.nextSequence}`): EventState {
  const prize = state.prizes.find((p) => p.id === prizeId)
  const records = participantIds.map((participantId, i) => ({
    id: `win:${state.nextSequence + i}`,
    prizeId,
    prizeName: prize?.name ?? '',
    participantId,
    snapshot: { fullName: state.participants.find((p) => p.id === participantId)?.fullName ?? '' },
    batchId,
    sequence: state.nextSequence + i,
    drawnAt: T0,
  }))
  return { ...state, winners: [...state.winners, ...records], nextSequence: state.nextSequence + records.length }
}

export function pid(n: number): string {
  return `emp:E${String(n).padStart(3, '0')}`
}

/** Recursively freezes a value so accidental mutation throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value)) deepFreeze(v)
  }
  return value
}
