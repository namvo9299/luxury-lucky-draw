import { AUDIT_MAX_ENTRIES } from '@/constants'
import type { AuditAction, AuditEntry, EventState } from '@/types'
import { newId } from '@/utils/ids'

/** Returns a new state with one audit entry appended; keeps at most AUDIT_MAX_ENTRIES (oldest dropped). */
export function appendAudit(state: EventState, action: AuditAction, detail: string, now: string): EventState {
  const entry: AuditEntry = { id: newId('audit'), at: now, action, detail }
  const audit = [...state.audit, entry]
  const overflow = audit.length - AUDIT_MAX_ENTRIES
  return { ...state, audit: overflow > 0 ? audit.slice(overflow) : audit }
}
