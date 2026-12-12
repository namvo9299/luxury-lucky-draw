// Draw engine (SPEC §6): planDraw selects, commitDraw re-validates and records.
import { AUDIT_MAX_ENTRIES } from '@/constants'
import type { DrawError, DrawPlan, EventState, ID, Participant, Prize, Result, WinnerRecord, WinnerSnapshot } from '@/types'
import { newId } from '@/utils/ids'
import { err, ok } from '@/utils/result'
import { appendAudit } from './audit'
import { countDrawn, findPrize, getEligibleParticipants } from './eligibility'
import { pickDistinct, type Rng } from './rng'

/** Prize-level checks shared by plan and commit. */
function checkPrize(state: EventState, prizeId: ID, count: number): Result<Prize, DrawError> {
  const prize = findPrize(state, prizeId)
  if (!prize) return err({ code: 'PRIZE_NOT_FOUND' })
  if (!prize.enabled) return err({ code: 'PRIZE_DISABLED' })
  const remaining = Math.max(0, prize.quantity - countDrawn(state, prizeId))
  if (remaining === 0) return err({ code: 'PRIZE_COMPLETE' })
  if (!Number.isInteger(count) || count < 1) return err({ code: 'INVALID_COUNT' })
  if (count > remaining) return err({ code: 'EXCEEDS_REMAINING', remaining })
  return ok(prize)
}

/** Selects `count` distinct eligible participants for `prizeId`. Does not change state. */
export function planDraw(state: EventState, prizeId: ID, count: number, rng: Rng): Result<DrawPlan, DrawError> {
  const checked = checkPrize(state, prizeId, count)
  if (!checked.ok) return checked
  const eligibleIds = getEligibleParticipants(state, prizeId).map((p) => p.id)
  if (eligibleIds.length === 0) return err({ code: 'NO_ELIGIBLE' })
  if (eligibleIds.length < count) return err({ code: 'INSUFFICIENT_ELIGIBLE', available: eligibleIds.length })
  return ok({ batchId: newId('batch'), prizeId, participantIds: pickDistinct(eligibleIds, count, rng) })
}

function snapshotOf(p: Participant): WinnerSnapshot {
  return {
    fullName: p.fullName,
    ...(p.employeeId !== undefined && { employeeId: p.employeeId }),
    ...(p.department !== undefined && { department: p.department }),
    ...(p.email !== undefined && { email: p.email }),
  }
}

/**
 * Records a plan against `state` (which may differ from the planning state).
 * Re-validates prize, remaining, distinctness and eligibility of every id.
 * Idempotent: if the batchId is already recorded, returns ok with the same state object.
 */
export function commitDraw(state: EventState, plan: DrawPlan, now: string): Result<EventState, DrawError> {
  if (state.winners.some((w) => w.batchId === plan.batchId)) return ok(state)

  const checked = checkPrize(state, plan.prizeId, plan.participantIds.length)
  if (!checked.ok) return checked
  const prize = checked.value

  if (new Set(plan.participantIds).size !== plan.participantIds.length) return err({ code: 'DUPLICATE_IN_BATCH' })

  const eligible = new Map(getEligibleParticipants(state, plan.prizeId).map((p) => [p.id, p]))
  const winners: Participant[] = []
  for (const id of plan.participantIds) {
    const p = eligible.get(id)
    if (!p) return err({ code: 'INELIGIBLE_PARTICIPANT', participantId: id })
    winners.push(p)
  }

  const records: WinnerRecord[] = winners.map((p, i) => ({
    id: newId('win'),
    prizeId: prize.id,
    prizeName: prize.name,
    participantId: p.id,
    snapshot: snapshotOf(p),
    batchId: plan.batchId,
    sequence: state.nextSequence + i,
    drawnAt: now,
  }))

  const next: EventState = {
    ...state,
    winners: [...state.winners, ...records],
    nextSequence: state.nextSequence + records.length,
  }
  const names = winners.map((p) => (p.employeeId ? `${p.fullName} (${p.employeeId})` : p.fullName)).join(', ')
  return ok(appendAudit(next, 'draw', `${prize.name}: ${records.length} winner(s) — ${names}`, now))
}

/**
 * Puts a batch that is already recorded in `recorded` on top of `edited`: the same base
 * state with other edits made while the batch was being saved. Undefined when those edits
 * leave no room for the batch (its prize was removed, or its quantity lowered).
 */
export function mergeBatch(edited: EventState, recorded: EventState, batchId: ID): EventState | undefined {
  const records = recorded.winners.filter((w) => w.batchId === batchId)
  const prize = records[0] && findPrize(edited, records[0].prizeId)
  if (!prize || countDrawn(edited, prize.id) + records.length > prize.quantity) return undefined
  return {
    ...edited,
    winners: [...edited.winners, ...records],
    nextSequence: Math.max(edited.nextSequence, recorded.nextSequence),
    audit: [...edited.audit, ...recorded.audit.slice(-1)].slice(-AUDIT_MAX_ENTRIES),
  }
}
