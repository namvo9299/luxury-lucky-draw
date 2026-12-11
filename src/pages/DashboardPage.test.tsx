import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DashboardPage from '@/pages/DashboardPage'
import { DEMO_EVENT_NAME, loadDemoEvent } from '@/components/dashboard/loadDemo'
import { polyfillDom, renderWithI18n, resetStore } from '@/components/winners/testUtils'
import { useEventStore } from '@/store/eventStore'
import { selectPrizesSorted } from '@/store/selectors'

polyfillDom()

function statValue(label: string): string {
  const el = screen.getByText(label, { selector: 'p' })
  return el.parentElement?.querySelector('span')?.textContent ?? ''
}

describe('DashboardPage', () => {
  beforeEach(async () => {
    await resetStore()
    act(() => {
      window.location.hash = '#/'
    })
  })

  it('shows the first-run panel and loads the demo event', async () => {
    const user = userEvent.setup()
    renderWithI18n(<DashboardPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Load demo event' }))

    const data = useEventStore.getState().data
    expect(data.participants).toHaveLength(60)
    expect(data.prizes).toHaveLength(5)
    expect(data.event.name).toBe(DEMO_EVENT_NAME)
    expect(await screen.findByRole('heading', { level: 2, name: DEMO_EVENT_NAME })).toBeInTheDocument()
    expect(await screen.findByText('Demo event loaded: 60 participants, 5 prizes')).toBeInTheDocument()
  })

  it('keeps a custom event name when loading the demo', () => {
    act(() => {
      useEventStore.getState().updateEventInfo({ name: 'Tet Party' })
      loadDemoEvent()
    })
    expect(useEventStore.getState().data.event.name).toBe('Tet Party')
  })

  it('shows stats, progress, recent winners and readiness with demo data', async () => {
    act(() => {
      loadDemoEvent()
    })
    const grand = selectPrizesSorted(useEventStore.getState().data)[0]!
    const third = selectPrizesSorted(useEventStore.getState().data)[3]!
    await act(async () => {
      await useEventStore.getState().draw(grand.id, 1)
      await useEventStore.getState().draw(third.id, 3)
    })
    renderWithI18n(<DashboardPage />)

    expect(statValue('Participants')).toBe('60')
    expect(statValue('Prizes')).toBe('5')
    expect(statValue('Winner slots')).toBe('38')
    expect(statValue('Drawn')).toBe('4')
    expect(statValue('Remaining')).toBe('34')
    expect(Number(statValue('Unique winners'))).toBeGreaterThanOrEqual(3)

    const grandRow = screen.getByRole('button', { name: 'Open Grand Prize in Lucky Draw' })
    expect(within(grandRow).getByText('1 / 1')).toBeInTheDocument()
    expect(within(grandRow).getByText('Complete')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: 'Open Third Prize in Lucky Draw' })).getByText('In progress')).toBeInTheDocument()

    const recent = screen.getByRole('list', { name: 'Recent winners' })
    expect(within(recent).getAllByRole('listitem')).toHaveLength(4)

    const readiness = screen.getByRole('list', { name: 'Readiness' })
    expect(within(readiness).getByText('60 participants')).toBeInTheDocument()
    expect(within(readiness).getAllByText('Done')).toHaveLength(2)
    expect(within(readiness).getAllByText('To do')).toHaveLength(1)
  })

  it('sets the current prize and opens Lucky Draw when a prize is clicked', async () => {
    const user = userEvent.setup()
    act(() => {
      loadDemoEvent()
    })
    renderWithI18n(<DashboardPage />)
    await user.click(screen.getByRole('button', { name: 'Open Second Prize in Lucky Draw' }))
    const second = selectPrizesSorted(useEventStore.getState().data)[2]!
    expect(useEventStore.getState().data.currentPrizeId).toBe(second.id)
    await waitFor(() => expect(window.location.hash).toBe('#/draw'))
  })
})
