// Pure state commands (SPEC §4, §6). Every function returns new objects and never
// mutates its input. Operations that can fail return a typed Result.
import { CURRENT_SCHEMA_VERSION, DEFAULT_EVENT_INFO, MAX_SPIN_SECONDS, MIN_SPIN_SECONDS } from '@/constants'
import type {
  CommandError,
  EligibilityRule,
  EventInfo,
  EventState,
  ID,
  Participant,
  Prefs,
  Prize,
  Result,
} from '@/types'
import { newId, normalizeEmployeeId } from '@/utils/ids'
import { err, ok } from '@/utils/result'
import { appendAudit } from './audit'
import { countDrawn, findPrize } from './eligibility'

type CommandResult = Result<EventState, CommandError>

// ---------------------------------------------------------------- results

/** Removes every record of the batch that holds the highest sequence. */
export function undoLastBatch(state: EventState, now: string): CommandResult {
  if (state.winners.length === 0) return err({ code: 'NOTHING_TO_UNDO' })
  let last = state.winners[0]!
  for (const w of state.winners) if (w.sequence > last.sequence) last = w
  const removed = state.winners.filter((w) => w.batchId === last.batchId)
  const next: EventState = { ...state, winners: state.winners.filter((w) => w.batchId !== last.batchId) }
  const names = removed.map((w) => w.snapshot.fullName).join(', ')
  return ok(appendAudit(next, 'undo', `${last.prizeName}: removed ${removed.length} winner(s) — ${names}`, now))
}

/** Removes all winner records of one prize. */
export function resetPrize(state: EventState, prizeId: ID, now: string): CommandResult {
  const prize = findPrize(state, prizeId)
  if (!prize) return err({ code: 'PRIZE_NOT_FOUND', prizeId })
  const kept = state.winners.filter((w) => w.prizeId !== prizeId)
  const removed = state.winners.length - kept.length
  return ok(appendAudit({ ...state, winners: kept }, 'reset-prize', `${prize.name}: removed ${removed} winner(s)`, now))
}

/** Removes every winner record and restarts the sequence at 1. */
export function resetAllResults(state: EventState, now: string): EventState {
  const removed = state.winners.length
  return appendAudit({ ...state, winners: [], nextSequence: 1 }, 'reset-all', `Removed ${removed} winner(s)`, now)
}

/**
 * Starts a new event: keeps prefs (and participants when asked); resets event info,
 * prizes, winners, current prize and sequence; audit restarts with one `new-event` entry.
 */
export function newEvent(state: EventState, opts: { keepParticipants: boolean }, now: string): EventState {
  const participants = opts.keepParticipants ? state.participants : []
  const fresh: EventState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    event: { ...DEFAULT_EVENT_INFO },
    participants,
    prizes: [],
    winners: [],
    audit: [],
    prefs: state.prefs,
    nextSequence: 1,
  }
  const detail = opts.keepParticipants ? `New event (kept ${participants.length} participant(s))` : 'New event'
  return appendAudit(fresh, 'new-event', detail, now)
}

// ---------------------------------------------------------------- participants

function cleanOptional(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const t = value.trim()
  return t === '' ? undefined : t
}

function employeeKey(p: { employeeId?: string }): string {
  return p.employeeId === undefined ? '' : normalizeEmployeeId(p.employeeId)
}

function withOptional<T extends object, K extends string>(obj: T, key: K, value: string | undefined): T {
  const copy = { ...obj } as Record<string, unknown>
  if (value === undefined) delete copy[key]
  else copy[key] = value
  return copy as T
}

export interface AddParticipantsResult {
  state: EventState
  added: Participant[]
  skipped: Participant[]
}

/**
 * Adds participants. Skipped: empty full name, an id already present, or a normalized
 * employeeId already present (in state or earlier in the same batch). If an incoming
 * `emp:` id collides with an existing participant whose employeeId was since changed,
 * the newcomer gets a fresh `gen:` id instead of being dropped.
 * Returns the same state object when nothing is added.
 */
export function addParticipants(
  state: EventState,
  participants: readonly Participant[],
  now: string,
  action: 'import-participants' | 'participant-add' = 'import-participants',
): AddParticipantsResult {
  const ids = new Set(state.participants.map((p) => p.id))
  const empKeys = new Set(state.participants.map(employeeKey).filter((k) => k !== ''))
  const added: Participant[] = []
  const skipped: Participant[] = []

  for (const input of participants) {
    const fullName = input.fullName.trim()
    const key = employeeKey(input)
    if (fullName === '' || (key !== '' && empKeys.has(key))) {
      skipped.push(input)
      continue
    }
    let id = input.id
    if (ids.has(id)) {
      if (key === '') {
        skipped.push(input)
        continue
      }
      id = newId('gen')
    }
    let p: Participant = { ...input, id, fullName, extra: { ...input.extra } }
    p = withOptional(p, 'employeeId', cleanOptional(input.employeeId))
    p = withOptional(p, 'department', cleanOptional(input.department))
    p = withOptional(p, 'email', cleanOptional(input.email))
    ids.add(id)
    if (key !== '') empKeys.add(key)
    added.push(p)
  }

  if (added.length === 0) return { state, added, skipped }
  const next = { ...state, participants: [...state.participants, ...added] }
  const detail =
    action === 'participant-add' && added.length === 1
      ? `Added ${added[0]!.fullName}`
      : `Added ${added.length} participant(s), skipped ${skipped.length}`
  return { state: appendAudit(next, action, detail, now), added, skipped }
}

export type ParticipantPatch = Partial<Pick<Participant, 'employeeId' | 'fullName' | 'department' | 'email' | 'extra'>>

/**
 * Updates a participant. The id never changes (even when employeeId does).
 * Rejects an empty full name, or an employeeId already used by another participant.
 * Empty/blank optional strings remove the field. Existing winner snapshots are untouched.
 */
export function updateParticipant(state: EventState, participantId: ID, patch: ParticipantPatch, now: string): CommandResult {
  const current = state.participants.find((p) => p.id === participantId)
  if (!current) return err({ code: 'PARTICIPANT_NOT_FOUND', participantId })

  let next: Participant = { ...current }
  if (patch.fullName !== undefined) {
    const fullName = patch.fullName.trim()
    if (fullName === '') return err({ code: 'INVALID_NAME' })
    next.fullName = fullName
  }
  if ('employeeId' in patch) {
    const employeeId = cleanOptional(patch.employeeId)
    if (employeeId !== undefined) {
      const key = normalizeEmployeeId(employeeId)
      const other = state.participants.find((p) => p.id !== participantId && employeeKey(p) === key)
      if (other) return err({ code: 'EMPLOYEE_ID_CONFLICT', employeeId, conflictingParticipantId: other.id })
    }
    next = withOptional(next, 'employeeId', employeeId)
  }
  if ('department' in patch) next = withOptional(next, 'department', cleanOptional(patch.department))
  if ('email' in patch) next = withOptional(next, 'email', cleanOptional(patch.email))
  if (patch.extra !== undefined) next.extra = { ...patch.extra }

  const participants = state.participants.map((p) => (p.id === participantId ? next : p))
  return ok(appendAudit({ ...state, participants }, 'participant-update', `Updated ${next.fullName}`, now))
}

/** Removes a participant from the master list; their winner records (snapshots) are kept. */
export function removeParticipant(state: EventState, participantId: ID, now: string): CommandResult {
  const current = state.participants.find((p) => p.id === participantId)
  if (!current) return err({ code: 'PARTICIPANT_NOT_FOUND', participantId })
  const participants = state.participants.filter((p) => p.id !== participantId)
  const label = current.employeeId ? `${current.fullName} (${current.employeeId})` : current.fullName
  return ok(appendAudit({ ...state, participants }, 'participant-delete', `Deleted ${label}`, now))
}

// ---------------------------------------------------------------- prizes

export interface PrizeInput {
  name: string
  description?: string
  imageId?: ID
  quantity: number
  value?: string
  enabled?: boolean
  eligibility: EligibilityRule
}

export type PrizePatch = Partial<PrizeInput>

function isValidQuantity(q: number): boolean {
  return Number.isInteger(q) && q >= 1
}

function sortByOrder(prizes: readonly Prize[]): Prize[] {
  return [...prizes].sort((a, b) => a.order - b.order)
}

/** Adds a prize at the end of the display order. */
export function addPrize(state: EventState, input: PrizeInput, now: string): Result<{ state: EventState; prize: Prize }, CommandError> {
  const name = input.name.trim()
  if (name === '') return err({ code: 'INVALID_NAME' })
  if (!isValidQuantity(input.quantity)) return err({ code: 'INVALID_QUANTITY' })
  const order = state.prizes.reduce((m, p) => Math.max(m, p.order + 1), 0)
  let prize: Prize = {
    id: newId('prize'),
    name,
    description: input.description?.trim() ?? '',
    quantity: input.quantity,
    order,
    enabled: input.enabled ?? true,
    eligibility: input.eligibility,
    createdAt: now,
  }
  prize = withOptional(prize, 'imageId', cleanOptional(input.imageId))
  prize = withOptional(prize, 'value', cleanOptional(input.value))
  const next = appendAudit({ ...state, prizes: [...state.prizes, prize] }, 'prize-add', `Added ${name} ×${prize.quantity}`, now)
  return ok({ state: next, prize })
}

/**
 * Updates a prize. Rejects an empty name, a non-positive/non-integer quantity, or a
 * quantity below the number already drawn. Existing winner records keep their prizeName.
 */
export function updatePrize(state: EventState, prizeId: ID, patch: PrizePatch, now: string): CommandResult {
  const current = findPrize(state, prizeId)
  if (!current) return err({ code: 'PRIZE_NOT_FOUND', prizeId })

  let next: Prize = { ...current }
  if (patch.name !== undefined) {
    const name = patch.name.trim()
    if (name === '') return err({ code: 'INVALID_NAME' })
    next.name = name
  }
  if (patch.quantity !== undefined) {
    if (!isValidQuantity(patch.quantity)) return err({ code: 'INVALID_QUANTITY' })
    const drawn = countDrawn(state, prizeId)
    if (patch.quantity < drawn) return err({ code: 'QUANTITY_BELOW_DRAWN', drawn })
    next.quantity = patch.quantity
  }
  if (patch.description !== undefined) next.description = patch.description.trim()
  if (patch.enabled !== undefined) next.enabled = patch.enabled
  if (patch.eligibility !== undefined) next.eligibility = patch.eligibility
  if ('imageId' in patch) next = withOptional(next, 'imageId', cleanOptional(patch.imageId))
  if ('value' in patch) next = withOptional(next, 'value', cleanOptional(patch.value))

  const prizes = state.prizes.map((p) => (p.id === prizeId ? next : p))
  return ok(appendAudit({ ...state, prizes }, 'prize-update', `Updated ${next.name}`, now))
}

/** Removes a prize and its winner records (audited). Remaining prizes are re-numbered 0..n-1. */
export function removePrize(state: EventState, prizeId: ID, now: string): CommandResult {
  const prize = findPrize(state, prizeId)
  if (!prize) return err({ code: 'PRIZE_NOT_FOUND', prizeId })
  const prizes = sortByOrder(state.prizes.filter((p) => p.id !== prizeId)).map((p, i) => (p.order === i ? p : { ...p, order: i }))
  const winners = state.winners.filter((w) => w.prizeId !== prizeId)
  const removed = state.winners.length - winners.length
  let next: EventState = { ...state, prizes, winners }
  if (next.currentPrizeId === prizeId) {
    next = { ...next }
    delete next.currentPrizeId
  }
  return ok(appendAudit(next, 'prize-delete', `Deleted ${prize.name} (removed ${removed} winner(s))`, now))
}

/** Sets display order to the given permutation of all prize ids. */
export function reorderPrizes(state: EventState, orderedIds: readonly ID[]): CommandResult {
  const byId = new Map(state.prizes.map((p) => [p.id, p]))
  if (orderedIds.length !== byId.size || new Set(orderedIds).size !== orderedIds.length || orderedIds.some((id) => !byId.has(id))) {
    return err({ code: 'INVALID_ORDER' })
  }
  const prizes = orderedIds.map((id, i) => {
    const p = byId.get(id)!
    return p.order === i ? p : { ...p, order: i }
  })
  return ok({ ...state, prizes })
}

export function setPrizeEnabled(state: EventState, prizeId: ID, enabled: boolean, now: string): CommandResult {
  const prize = findPrize(state, prizeId)
  if (!prize) return err({ code: 'PRIZE_NOT_FOUND', prizeId })
  if (prize.enabled === enabled) return ok(state)
  const prizes = state.prizes.map((p) => (p.id === prizeId ? { ...p, enabled } : p))
  return ok(appendAudit({ ...state, prizes }, 'prize-update', `${enabled ? 'Enabled' : 'Disabled'} ${prize.name}`, now))
}

/** Sets (or clears, with undefined) the current prize. */
export function setCurrentPrize(state: EventState, prizeId: ID | undefined): CommandResult {
  if (prizeId === undefined) {
    const next = { ...state }
    delete next.currentPrizeId
    return ok(next)
  }
  if (!findPrize(state, prizeId)) return err({ code: 'PRIZE_NOT_FOUND', prizeId })
  return ok({ ...state, currentPrizeId: prizeId })
}

// ---------------------------------------------------------------- event & prefs

/** Copy of `patch` without keys whose value is undefined. */
function definedOnly<T extends object>(patch: Partial<T>): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Partial<T>
}

const REMOVABLE = ['logoImageId', 'backgroundImageId', 'musicId', 'musicName'] as const

/**
 * Shallow-merges event info (undefined values are ignored), except that an explicit
 * `undefined` for one of these removes the file: logo, background, music.
 */
export function updateEventInfo(state: EventState, patch: Partial<EventInfo>): EventState {
  const event: EventInfo = { ...state.event, ...definedOnly(patch) }
  for (const key of REMOVABLE) if (key in patch && patch[key] === undefined) delete event[key]
  return { ...state, event }
}

export function clampSpinSeconds(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(MAX_SPIN_SECONDS, Math.max(MIN_SPIN_SECONDS, value))
}

/** Shallow-merges prefs (undefined values ignored); volume and spin time are clamped (non-finite values ignored). */
export function updatePrefs(state: EventState, patch: Partial<Prefs>): EventState {
  const prefs: Prefs = { ...state.prefs, ...definedOnly(patch) }
  if (patch.volume !== undefined) {
    prefs.volume = Number.isFinite(patch.volume) ? Math.min(1, Math.max(0, patch.volume)) : state.prefs.volume
  }
  if (patch.spinSeconds !== undefined) {
    prefs.spinSeconds = clampSpinSeconds(patch.spinSeconds, state.prefs.spinSeconds)
  }
  return { ...state, prefs }
}
