// Shared setup for participants component tests (imported only by *.test.tsx).
import { act } from '@testing-library/react'
import { useEventStore } from '@/store/eventStore'
import type { Participant, WinnerRecord } from '@/types'

/** Radix Select needs pointer-capture and scrollIntoView, which jsdom lacks. */
export function polyfillRadix(): void {
  const proto = Element.prototype as unknown as Record<string, unknown>
  proto.hasPointerCapture ??= () => false
  proto.setPointerCapture ??= () => {}
  proto.releasePointerCapture ??= () => {}
  proto.scrollIntoView ??= () => {}
}

/** The page uses the singleton store (fake-indexeddb): start each test empty. */
export async function resetStore(): Promise<void> {
  await act(async () => {
    await useEventStore.getState().hydrate()
    await useEventStore.getState().resetApplication()
  })
}

export function person(employeeId: string | undefined, fullName: string, department?: string, email?: string): Participant {
  const p: Participant = {
    id: employeeId ? `emp:${employeeId.toUpperCase()}` : `gen:${fullName}`,
    fullName,
    extra: {},
    createdAt: '2026-12-01T10:00:00.000Z',
  }
  if (employeeId) p.employeeId = employeeId
  if (department) p.department = department
  if (email) p.email = email
  return p
}

export function seed(participants: Participant[], winners: WinnerRecord[] = []): void {
  act(() => {
    const s = useEventStore.getState()
    s.addParticipants(participants, 'import-participants')
    if (winners.length > 0) useEventStore.setState({ data: { ...useEventStore.getState().data, winners } })
  })
}
