// Loads the demo event (60 sample participants + 5 sample prizes) through the store.
import { DEFAULT_EVENT_INFO } from '@/constants'
import { generateSampleParticipants, SAMPLE_PRIZES } from '@/services/excel/sample'
import { useEventStore } from '@/store/eventStore'
import { nowIso } from '@/utils/dates'

export const DEMO_EVENT_NAME = 'Year End Gala 2026'

/** Adds the sample data; renames the event when it still has the default name. */
export function loadDemoEvent(): { participants: number; prizes: number } {
  const store = useEventStore.getState()
  const { added } = store.addParticipants(generateSampleParticipants(60, nowIso()), 'import-participants')
  let prizes = 0
  for (const input of SAMPLE_PRIZES) if (useEventStore.getState().addPrize(input).ok) prizes++
  const name = useEventStore.getState().data.event.name.trim()
  if (name === '' || name === DEFAULT_EVENT_INFO.name) useEventStore.getState().updateEventInfo({ name: DEMO_EVENT_NAME })
  return { participants: added.length, prizes }
}

export function hasEventData(): boolean {
  const d = useEventStore.getState().data
  return d.participants.length > 0 || d.prizes.length > 0 || d.winners.length > 0
}
