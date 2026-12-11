/** `${prefix}:${uuid}` using crypto.randomUUID (ids only; never used for winner selection). */
export function newId(prefix: string): string {
  return `${prefix}:${crypto.randomUUID()}`
}

/** Canonical form of an employee id: trimmed and uppercased. */
export function normalizeEmployeeId(employeeId: string): string {
  return employeeId.trim().toUpperCase()
}

/**
 * Stable participant id: `emp:<NORMALIZED>` when an employee id is present,
 * otherwise `gen:<uuid>`. The id never changes after creation.
 */
export function participantIdFor(employeeId?: string): string {
  const normalized = employeeId === undefined ? '' : normalizeEmployeeId(employeeId)
  return normalized ? `emp:${normalized}` : newId('gen')
}
