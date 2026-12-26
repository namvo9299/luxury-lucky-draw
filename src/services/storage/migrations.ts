// Runtime validation + schema migration of persisted/imported state (SPEC §7).
// Hand-written guards; no dependencies on the DOM or IndexedDB.
import { CURRENT_SCHEMA_VERSION, DEFAULT_EVENT_INFO, DEFAULT_PREFS } from '@/constants'
import { clampSpinSeconds } from '@/services/draw/commands'
import type {
  AuditAction,
  AuditEntry,
  EligibilityRule,
  EventInfo,
  EventState,
  Participant,
  Prefs,
  Prize,
  Result,
  WinnerRecord,
  WinnerSnapshot,
} from '@/types'
import { nowIso } from '@/utils/dates'
import { err, ok } from '@/utils/result'

type Raw = Record<string, unknown>

/**
 * Upgrade steps: MIGRATIONS[v] converts a raw v-state into a raw (v+1)-state.
 * Add `1: (s) => ({ ...s, schemaVersion: 2, ... })` when schema v2 is introduced.
 */
const MIGRATIONS: Readonly<Record<number, (s: Raw) => Raw>> = {}

class MigrationError extends Error {}

function fail(message: string): never {
  throw new MigrationError(message)
}

function isRecord(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

const AUDIT_ACTIONS: ReadonlySet<string> = new Set<AuditAction>([
  'draw',
  'undo',
  'reset-prize',
  'reset-all',
  'new-event',
  'import-participants',
  'import-backup',
  'participant-add',
  'participant-update',
  'participant-delete',
  'prize-add',
  'prize-update',
  'prize-delete',
])

const ELIGIBILITY: ReadonlySet<string> = new Set<EligibilityRule>(['allow-previous', 'exclude-previous'])

function reqString(o: Raw, key: string, path: string, nonEmpty = false): string {
  const v = o[key]
  if (typeof v !== 'string' || (nonEmpty && v.trim() === '')) fail(`${path}.${key} must be a ${nonEmpty ? 'non-empty ' : ''}string`)
  return v
}

/** Optional string: absent/null → undefined; string kept; anything else is an error. */
function optString(o: Raw, key: string, path: string): string | undefined {
  const v = o[key]
  if (v === undefined || v === null) return undefined
  if (typeof v !== 'string') fail(`${path}.${key} must be a string`)
  return v
}

function setOpt<T extends object>(obj: T, key: string, value: string | undefined): T {
  if (value !== undefined) (obj as Raw)[key] = value
  return obj
}

function stringOr(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback
}

function arrayField(o: Raw, key: string): unknown[] {
  const v = o[key]
  if (v === undefined || v === null) return []
  if (!Array.isArray(v)) fail(`${key} must be an array`)
  return v
}

function assertUnique(ids: readonly string[], what: string): void {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) fail(`duplicate ${what} id "${id}"`)
    seen.add(id)
  }
}

function readEvent(v: unknown): EventInfo {
  if (v === undefined || v === null) return { ...DEFAULT_EVENT_INFO }
  if (!isRecord(v)) fail('event must be an object')
  const event: EventInfo = {
    name: stringOr(v.name, DEFAULT_EVENT_INFO.name),
    subtitle: stringOr(v.subtitle, DEFAULT_EVENT_INFO.subtitle),
    welcomeMessage: stringOr(v.welcomeMessage, DEFAULT_EVENT_INFO.welcomeMessage),
    showWelcome: typeof v.showWelcome === 'boolean' ? v.showWelcome : DEFAULT_EVENT_INFO.showWelcome,
  }
  for (const key of ['logoImageId', 'backgroundImageId', 'musicId', 'musicName'] as const) {
    const value = v[key]
    if (typeof value === 'string' && value !== '') event[key] = value
  }
  return event
}

function readPrefs(v: unknown): Prefs {
  if (v === undefined || v === null) return { ...DEFAULT_PREFS }
  if (!isRecord(v)) fail('prefs must be an object')
  return {
    lang: v.lang === 'en' || v.lang === 'vi' ? v.lang : DEFAULT_PREFS.lang,
    soundOn: typeof v.soundOn === 'boolean' ? v.soundOn : DEFAULT_PREFS.soundOn,
    volume: typeof v.volume === 'number' && Number.isFinite(v.volume) ? Math.min(1, Math.max(0, v.volume)) : DEFAULT_PREFS.volume,
    musicOn: typeof v.musicOn === 'boolean' ? v.musicOn : DEFAULT_PREFS.musicOn,
    // Before the spin time was a setting of its own, `fast` also meant a 2 s spin.
    spinSeconds: clampSpinSeconds(v.spinSeconds, v.revealSpeed === 'fast' ? 2 : DEFAULT_PREFS.spinSeconds),
    revealSpeed: v.revealSpeed === 'normal' || v.revealSpeed === 'fast' ? v.revealSpeed : DEFAULT_PREFS.revealSpeed,
  }
}

function readExtra(v: unknown, path: string): Record<string, string> {
  if (v === undefined || v === null) return {}
  if (!isRecord(v)) fail(`${path}.extra must be an object`)
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'string') out[k] = val
    else if (typeof val === 'number' || typeof val === 'boolean') out[k] = String(val)
  }
  return out
}

function readParticipant(v: unknown, i: number, now: string): Participant {
  const path = `participants[${i}]`
  if (!isRecord(v)) fail(`${path} must be an object`)
  const p: Participant = {
    id: reqString(v, 'id', path, true),
    fullName: reqString(v, 'fullName', path),
    extra: readExtra(v.extra, path),
    createdAt: stringOr(v.createdAt, now),
  }
  setOpt(p, 'employeeId', optString(v, 'employeeId', path))
  setOpt(p, 'department', optString(v, 'department', path))
  setOpt(p, 'email', optString(v, 'email', path))
  return p
}

function readPrize(v: unknown, i: number, now: string): Prize {
  const path = `prizes[${i}]`
  if (!isRecord(v)) fail(`${path} must be an object`)
  const quantity = v.quantity
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0) fail(`${path}.quantity must be a non-negative integer`)
  const eligibility = v.eligibility
  if (typeof eligibility !== 'string' || !ELIGIBILITY.has(eligibility)) fail(`${path}.eligibility is invalid`)
  const p: Prize = {
    id: reqString(v, 'id', path, true),
    name: reqString(v, 'name', path),
    description: stringOr(v.description, ''),
    quantity,
    order: typeof v.order === 'number' && Number.isFinite(v.order) ? v.order : i,
    enabled: typeof v.enabled === 'boolean' ? v.enabled : true,
    eligibility: eligibility as EligibilityRule,
    createdAt: stringOr(v.createdAt, now),
  }
  setOpt(p, 'imageId', optString(v, 'imageId', path))
  setOpt(p, 'value', optString(v, 'value', path))
  return p
}

function readWinner(v: unknown, i: number, prizeNames: ReadonlyMap<string, string>): WinnerRecord {
  const path = `winners[${i}]`
  if (!isRecord(v)) fail(`${path} must be an object`)
  const sequence = v.sequence
  if (typeof sequence !== 'number' || !Number.isInteger(sequence) || sequence < 1) fail(`${path}.sequence must be a positive integer`)
  const s = v.snapshot
  if (!isRecord(s)) fail(`${path}.snapshot must be an object`)
  const snapshot: WinnerSnapshot = { fullName: reqString(s, 'fullName', `${path}.snapshot`) }
  setOpt(snapshot, 'employeeId', optString(s, 'employeeId', `${path}.snapshot`))
  setOpt(snapshot, 'department', optString(s, 'department', `${path}.snapshot`))
  setOpt(snapshot, 'email', optString(s, 'email', `${path}.snapshot`))
  const prizeId = reqString(v, 'prizeId', path, true)
  return {
    id: reqString(v, 'id', path, true),
    prizeId,
    prizeName: typeof v.prizeName === 'string' ? v.prizeName : (prizeNames.get(prizeId) ?? ''),
    participantId: reqString(v, 'participantId', path, true),
    snapshot,
    batchId: reqString(v, 'batchId', path, true),
    sequence,
    drawnAt: reqString(v, 'drawnAt', path),
  }
}

/** Malformed audit entries are dropped rather than failing the whole state. */
function readAudit(list: unknown[]): AuditEntry[] {
  const out: AuditEntry[] = []
  for (const v of list) {
    if (!isRecord(v)) continue
    const { id, at, action, detail } = v
    if (typeof id !== 'string' || typeof at !== 'string' || typeof action !== 'string' || !AUDIT_ACTIONS.has(action)) continue
    out.push({ id, at, action: action as AuditAction, detail: typeof detail === 'string' ? detail : '' })
  }
  return out
}

function normalizeCurrent(s: Raw, now: string): EventState {
  const participants = arrayField(s, 'participants').map((v, i) => readParticipant(v, i, now))
  const prizes = arrayField(s, 'prizes').map((v, i) => readPrize(v, i, now))
  const prizeNames = new Map(prizes.map((p) => [p.id, p.name]))
  const winners = arrayField(s, 'winners').map((v, i) => readWinner(v, i, prizeNames))
  assertUnique(participants.map((p) => p.id), 'participant')
  assertUnique(prizes.map((p) => p.id), 'prize')
  assertUnique(winners.map((w) => w.id), 'winner')

  const maxSequence = winners.reduce((m, w) => Math.max(m, w.sequence), 0)
  const rawNext = s.nextSequence
  const storedNext = typeof rawNext === 'number' && Number.isInteger(rawNext) && rawNext >= 1 ? rawNext : 1

  const state: EventState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    event: readEvent(s.event),
    participants,
    prizes,
    winners,
    audit: readAudit(arrayField(s, 'audit')),
    prefs: readPrefs(s.prefs),
    nextSequence: Math.max(storedNext, maxSequence + 1),
  }
  const current = s.currentPrizeId
  if (typeof current === 'string' && prizeNames.has(current)) state.currentPrizeId = current
  return state
}

/**
 * Validates an unknown value (from IndexedDB or a backup file) and upgrades it to the
 * current schema. Missing optional fields get defaults; future versions are rejected.
 */
export function migrate(raw: unknown, now: string = nowIso()): Result<EventState, string> {
  try {
    if (!isRecord(raw)) fail('state must be an object')
    const version = raw.schemaVersion
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) fail('schemaVersion must be a positive integer')
    if (version > CURRENT_SCHEMA_VERSION) {
      fail(`data uses schema version ${version}, but this app supports up to version ${CURRENT_SCHEMA_VERSION}; please update the app`)
    }
    let s: Raw = raw
    for (let v = version; v < CURRENT_SCHEMA_VERSION; v++) {
      const step = MIGRATIONS[v]
      if (!step) fail(`no migration from schema version ${v}`)
      s = step(s)
    }
    return ok(normalizeCurrent(s, now))
  } catch (e) {
    if (e instanceof MigrationError) return err(`Invalid data: ${e.message}`)
    throw e
  }
}
