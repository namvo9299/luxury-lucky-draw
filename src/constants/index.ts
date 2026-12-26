import type { EventInfo, EventState, Prefs } from '@/types'

export const CURRENT_SCHEMA_VERSION = 1

/** Maximum number of audit entries kept (oldest dropped first). */
export const AUDIT_MAX_ENTRIES = 1000

export const MIN_SPIN_SECONDS = 2
export const MAX_SPIN_SECONDS = 30

export const DEFAULT_EVENT_INFO: Readonly<EventInfo> = Object.freeze({
  name: 'Year End Gala',
  subtitle: '',
  welcomeMessage: '',
  showWelcome: false,
})

export const DEFAULT_PREFS: Readonly<Prefs> = Object.freeze({
  lang: 'en',
  soundOn: true,
  volume: 0.7,
  musicOn: true,
  spinSeconds: 4.5,
  revealSpeed: 'normal',
})

export function createEmptyState(): EventState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    event: { ...DEFAULT_EVENT_INFO },
    participants: [],
    prizes: [],
    winners: [],
    audit: [],
    prefs: { ...DEFAULT_PREFS },
    nextSequence: 1,
  }
}
