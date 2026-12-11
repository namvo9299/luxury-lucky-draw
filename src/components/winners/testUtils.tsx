// Shared setup for winners/dashboard/settings page tests (imported only by *.test.tsx).
import type { ReactElement } from 'react'
import { act, render } from '@testing-library/react'
import { Toaster } from '@/components/common'
import { I18nProvider } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import type { EventState, Participant, Prize, WinnerRecord } from '@/types'

/** Radix Select/Switch/Dropdown need APIs jsdom lacks. */
export function polyfillDom(): void {
  const proto = Element.prototype as unknown as Record<string, unknown>
  proto.hasPointerCapture ??= () => false
  proto.setPointerCapture ??= () => {}
  proto.releasePointerCapture ??= () => {}
  proto.scrollIntoView ??= () => {}
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
}

/** Pages use the singleton store (fake-indexeddb): start each test empty. */
export async function resetStore(): Promise<void> {
  await act(async () => {
    await useEventStore.getState().hydrate()
    await useEventStore.getState().resetApplication()
  })
}

export function renderWithI18n(ui: ReactElement) {
  return render(
    <I18nProvider lang="en">
      {ui}
      <Toaster />
    </I18nProvider>,
  )
}

export function setData(patch: Partial<EventState>): void {
  act(() => {
    useEventStore.setState({ data: { ...useEventStore.getState().data, ...patch } })
  })
}

export const P = (n: number, fullName: string, department: string): Participant => ({
  id: `emp:E00${n}`,
  employeeId: `E00${n}`,
  fullName,
  department,
  email: `p${n}@example.com`,
  extra: {},
  createdAt: '2026-12-01T10:00:00.000Z',
})

export const prize = (id: string, name: string, quantity: number, order: number): Prize => ({
  id,
  name,
  description: '',
  quantity,
  order,
  enabled: true,
  eligibility: 'allow-previous',
  createdAt: '2026-12-01T10:00:00.000Z',
})

export function win(p: Participant, pz: Prize, sequence: number, batchId: string, drawnAt: string): WinnerRecord {
  return {
    id: `win:${sequence}`,
    prizeId: pz.id,
    prizeName: pz.name,
    participantId: p.id,
    snapshot: { employeeId: p.employeeId, fullName: p.fullName, department: p.department, email: p.email },
    batchId,
    sequence,
    drawnAt,
  }
}
