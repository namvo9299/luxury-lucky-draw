// Domain types (SPEC §4). Pure TypeScript: no React, no DOM, no store.

export type ID = string

export interface Participant {
  id: ID
  employeeId?: string
  fullName: string
  department?: string
  email?: string
  extra: Record<string, string>
  createdAt: string
}

export type EligibilityRule = 'allow-previous' | 'exclude-previous'

export interface Prize {
  id: ID
  name: string
  description: string
  imageId?: ID
  quantity: number
  order: number
  value?: string
  enabled: boolean
  eligibility: EligibilityRule
  createdAt: string
}

export interface WinnerSnapshot {
  employeeId?: string
  fullName: string
  department?: string
  email?: string
}

export interface WinnerRecord {
  id: ID
  prizeId: ID
  prizeName: string
  participantId: ID
  snapshot: WinnerSnapshot
  batchId: ID
  sequence: number
  drawnAt: string
}

export type AuditAction =
  | 'draw'
  | 'undo'
  | 'reset-prize'
  | 'reset-all'
  | 'new-event'
  | 'import-participants'
  | 'import-backup'
  | 'participant-add'
  | 'participant-update'
  | 'participant-delete'
  | 'prize-add'
  | 'prize-update'
  | 'prize-delete'

export interface AuditEntry {
  id: ID
  at: string
  action: AuditAction
  detail: string
}

export interface EventInfo {
  name: string
  subtitle: string
  logoImageId?: ID
  /** Picture behind the wheel. */
  backgroundImageId?: ID
  /** The operator's own music for the spin (stored with the images); the built-in loop when absent. */
  musicId?: ID
  musicName?: string
  welcomeMessage: string
  showWelcome: boolean
}

export type Lang = 'en' | 'vi'
export type RevealSpeed = 'normal' | 'fast'

export interface Prefs {
  lang: Lang
  soundOn: boolean
  /** 0..1 */
  volume: number
  /** Music while the wheel turns (needs soundOn). */
  musicOn: boolean
  /** How long the wheel turns. */
  spinSeconds: number
  /** How long each winner is shown. */
  revealSpeed: RevealSpeed
}

export interface EventState {
  schemaVersion: number
  event: EventInfo
  participants: Participant[]
  prizes: Prize[]
  winners: WinnerRecord[]
  audit: AuditEntry[]
  prefs: Prefs
  currentPrizeId?: ID
  nextSequence: number
}

/** Derived, never stored. */
export type PrizeStatus = 'not-started' | 'in-progress' | 'complete' | 'disabled'

export interface PrizeProgress {
  drawn: number
  remaining: number
  status: PrizeStatus
}

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }

export interface DrawPlan {
  batchId: ID
  prizeId: ID
  participantIds: ID[]
}

export type DrawError =
  | { code: 'PRIZE_NOT_FOUND' }
  | { code: 'PRIZE_DISABLED' }
  | { code: 'PRIZE_COMPLETE' }
  | { code: 'INVALID_COUNT' }
  | { code: 'EXCEEDS_REMAINING'; remaining: number }
  | { code: 'NO_ELIGIBLE' }
  | { code: 'INSUFFICIENT_ELIGIBLE'; available: number }
  | { code: 'DUPLICATE_IN_BATCH' }
  | { code: 'INELIGIBLE_PARTICIPANT'; participantId: ID }

export type DrawErrorCode = DrawError['code']

/** Errors returned by non-draw commands (services/draw/commands.ts). */
export type CommandError =
  | { code: 'NOTHING_TO_UNDO' }
  | { code: 'PRIZE_NOT_FOUND'; prizeId: ID }
  | { code: 'PARTICIPANT_NOT_FOUND'; participantId: ID }
  | { code: 'EMPLOYEE_ID_CONFLICT'; employeeId: string; conflictingParticipantId: ID }
  | { code: 'QUANTITY_BELOW_DRAWN'; drawn: number }
  | { code: 'INVALID_QUANTITY' }
  | { code: 'INVALID_NAME' }
  | { code: 'INVALID_ORDER' }

export type CommandErrorCode = CommandError['code']

/** Why a participant cannot win a given prize right now (null = eligible). */
export type IneligibilityReason =
  | 'PRIZE_NOT_FOUND'
  | 'PRIZE_DISABLED'
  | 'PRIZE_COMPLETE'
  | 'PARTICIPANT_NOT_FOUND'
  | 'ALREADY_WON_THIS_PRIZE'
  | 'ALREADY_WON_OTHER_PRIZE'
