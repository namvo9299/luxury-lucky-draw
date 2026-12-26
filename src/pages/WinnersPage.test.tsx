import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import WinnersPage from '@/pages/WinnersPage'
import { filterWinners, DEFAULT_WINNER_FILTER, lastBatch } from '@/components/winners/filterWinners'
import { P, prize, renderWithI18n, resetStore, setData, win } from '@/components/winners/testUtils'
import * as exportsModule from '@/services/export'
import { useEventStore } from '@/store/eventStore'
import { COMPACT_QUERY, mockMatchMedia } from '@/tests/matchMedia'

vi.mock('@/services/export', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/export')>()
  return {
    ...actual,
    buildWinnersWorkbook: vi.fn(actual.buildWinnersWorkbook),
    buildWinnersByPrizeWorkbook: vi.fn(actual.buildWinnersByPrizeWorkbook),
    buildFullResultsWorkbook: vi.fn(actual.buildFullResultsWorkbook),
    downloadWorkbook: vi.fn(),
  }
})

const an = P(1, 'Nguyễn Văn An', 'IT')
const binh = P(2, 'Trần Thị Bình', 'HR')
const chau = P(3, 'Lê Minh Châu', 'IT')
const dung = P(4, 'Phạm Đức Dũng', 'Sales')
const grand = prize('prize:grand', 'Grand Prize', 1, 0)
const first = prize('prize:first', 'First Prize', 3, 1)
const winners = [
  win(binh, first, 1, 'batch:aaaa1111', '2026-12-12T12:00:00.000Z'),
  win(chau, first, 2, 'batch:aaaa1111', '2026-12-12T12:00:00.000Z'),
  win(an, grand, 3, 'batch:bbbb2222', '2026-12-12T12:10:00.000Z'),
]

function seed() {
  setData({ participants: [an, binh, chau, dung], prizes: [grand, first], winners, nextSequence: 4 })
}

function rowNames(): string[] {
  const table = screen.getByRole('table', { name: 'Winners' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[1]!.textContent ?? '')
}

describe('filterWinners', () => {
  it('searches names and employee ids without diacritics, filters and sorts', () => {
    expect(filterWinners(winners, { ...DEFAULT_WINNER_FILTER, query: 'nguyen van' }).map((w) => w.sequence)).toEqual([3])
    expect(filterWinners(winners, { ...DEFAULT_WINNER_FILTER, query: 'e002' }).map((w) => w.sequence)).toEqual([1])
    expect(filterWinners(winners, { ...DEFAULT_WINNER_FILTER, prizeId: first.id }).map((w) => w.sequence)).toEqual([2, 1])
    expect(filterWinners(winners, { ...DEFAULT_WINNER_FILTER, department: 'IT' }).map((w) => w.sequence)).toEqual([3, 2])
    expect(filterWinners(winners, { ...DEFAULT_WINNER_FILTER, sort: 'oldest' }).map((w) => w.sequence)).toEqual([1, 2, 3])
  })

  it('finds the last batch', () => {
    expect(lastBatch(winners).map((w) => w.sequence)).toEqual([3])
    expect(lastBatch([])).toEqual([])
  })
})

describe('WinnersPage', () => {
  beforeEach(async () => {
    await resetStore()
    vi.clearAllMocks()
  })

  it('shows an empty state linking to Lucky Draw', () => {
    renderWithI18n(<WinnersPage />)
    expect(screen.getByText('No winners yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Lucky Draw' })).toBeInTheDocument()
  })

  it('lists winners newest first with search, prize filter and sort', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    expect(screen.getByText('3 winners · 2 batches')).toBeInTheDocument()
    expect(rowNames()).toEqual(['Nguyễn Văn An', 'Lê Minh Châu', 'Trần Thị Bình'])

    await user.type(screen.getByRole('searchbox', { name: 'Search winners' }), 'chau')
    expect(rowNames()).toEqual(['Lê Minh Châu'])
    await user.clear(screen.getByRole('searchbox', { name: 'Search winners' }))

    await user.click(screen.getByRole('combobox', { name: 'Sort by draw time' }))
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }))
    expect(rowNames()).toEqual(['Trần Thị Bình', 'Lê Minh Châu', 'Nguyễn Văn An'])

    await user.click(screen.getByRole('combobox', { name: 'Filter by prize' }))
    await user.click(await screen.findByRole('option', { name: 'Grand Prize' }))
    expect(rowNames()).toEqual(['Nguyễn Văn An'])
  })

  it('groups winners by prize with drawn / quantity', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'By prize' }))
    const firstSection = screen.getByRole('region', { name: 'First Prize' })
    expect(within(firstSection).getByText('2 / 3')).toBeInTheDocument()
    expect(within(firstSection).getAllByRole('row')).toHaveLength(3)
  })

  it('shows winner details with batch members and list status', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'View details of Trần Thị Bình' }))
    const dialog = await screen.findByRole('dialog', { name: 'Winner details' })
    expect(within(dialog).getByText('#2 Lê Minh Châu')).toBeInTheDocument()
    expect(within(dialog).getByText('Still in the participant list')).toBeInTheDocument()
  })

  describe('on compact layouts', () => {
    let media: ReturnType<typeof mockMatchMedia>
    beforeEach(() => {
      media = mockMatchMedia(COMPACT_QUERY)
    })
    afterEach(() => media.restore())

    it('lists cards instead of a table and opens the details from the name', async () => {
      const user = userEvent.setup()
      seed()
      renderWithI18n(<WinnersPage />)
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      const cards = within(screen.getByRole('list', { name: 'Winners' })).getAllByRole('listitem')
      expect(cards).toHaveLength(3)
      expect(cards[0]).toHaveTextContent('3Nguyễn Văn AnE001 · ITGrand Prize')

      await user.click(within(cards[2]!).getByRole('button', { name: 'View details of Trần Thị Bình' }))
      const dialog = await screen.findByRole('dialog', { name: 'Winner details' })
      expect(within(dialog).getByText('Trần Thị Bình')).toBeInTheDocument()
    })

    it('leaves the prize out of the cards in the grouped view', async () => {
      const user = userEvent.setup()
      seed()
      renderWithI18n(<WinnersPage />)
      await user.click(screen.getByRole('button', { name: 'By prize' }))
      const cards = within(screen.getByRole('list', { name: 'First Prize' })).getAllByRole('listitem')
      expect(cards).toHaveLength(2)
      expect(cards[0]).not.toHaveTextContent('First Prize')
    })
  })

  it('refuses to undo a draw made in another window after the dialog opened', async () => {
    seed()
    const user = userEvent.setup()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'Admin' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Undo last draw' }))
    const dialog = await screen.findByRole('dialog', { name: 'Undo the last draw?' })
    act(() => setData({ participants: [an, binh, chau, dung], prizes: [grand, first], winners: [...winners, win(dung, first, 4, 'batch:cccc3333', '2026-12-12T12:20:00.000Z')], nextSequence: 5 }))
    expect(dialog).toHaveTextContent('Nguyễn Văn An')
    await user.click(within(dialog).getByRole('button', { name: 'Undo draw' }))
    expect(useEventStore.getState().data.winners).toHaveLength(4)
  })

  it('undoes the last batch after confirming', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'Admin' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Undo last draw' }))
    const dialog = await screen.findByRole('dialog', { name: 'Undo the last draw?' })
    expect(within(dialog).getByTestId('undo-batch-info')).toHaveTextContent('Grand Prize · 1 winner ·')
    expect(within(dialog).getByText('Nguyễn Văn An')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Undo draw' }))
    await waitFor(() => expect(useEventStore.getState().data.winners.map((w) => w.sequence)).toEqual([1, 2]))
    expect(useEventStore.getState().data.audit.at(-1)?.action).toBe('undo')
  })

  it('requires typing RESET before resetting all results', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'Admin' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Reset all results' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset all results?' })
    const confirm = within(dialog).getByRole('button', { name: 'Reset all' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox'), 'RESE')
    expect(confirm).toBeDisabled()
    expect(useEventStore.getState().data.winners).toHaveLength(3)
    await user.type(within(dialog).getByRole('textbox'), 'T')
    await user.click(confirm)
    await waitFor(() => expect(useEventStore.getState().data.winners).toHaveLength(0))
  })

  it('resets a chosen prize showing its winner count', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'Admin' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Reset a prize…' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset a prize' })
    expect(within(dialog).getByText('1 winner will be removed.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'First Prize' }))
    expect(within(dialog).getByText('2 winners will be removed.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Reset prize' }))
    expect(useEventStore.getState().data.winners.map((w) => w.prizeId)).toEqual([grand.id])
  })

  it('exports through the builders and the download helper', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    const cases = [
      ['All winners', exportsModule.buildWinnersWorkbook, 'winners'],
      ['Winners by prize', exportsModule.buildWinnersByPrizeWorkbook, 'winners-by-prize'],
      ['Full event results', exportsModule.buildFullResultsWorkbook, 'full-results'],
    ] as const
    for (const [label, builder, kind] of cases) {
      await user.click(screen.getByRole('button', { name: 'Export' }))
      await user.click(await screen.findByRole('menuitem', { name: label }))
      expect(builder).toHaveBeenCalledTimes(1)
      const call = vi.mocked(exportsModule.downloadWorkbook).mock.calls.at(-1)
      expect(call?.[1]).toMatch(new RegExp(`^year-end-gala_${kind}_\\d{8}-\\d{4}\\.xlsx$`))
    }
    expect(exportsModule.downloadWorkbook).toHaveBeenCalledTimes(3)
    expect(await screen.findByText(/Exported year-end-gala_full-results_/)).toBeInTheDocument()
  })

  it('shows the audit log newest first when expanded', async () => {
    const user = userEvent.setup()
    seed()
    renderWithI18n(<WinnersPage />)
    await user.click(screen.getByRole('button', { name: 'Admin' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Undo last draw' }))
    await user.click(await screen.findByRole('button', { name: 'Undo draw' }))
    await user.click(await screen.findByRole('button', { name: /Show audit log/ }))
    expect(screen.getByText('Undo')).toBeInTheDocument()
    expect(screen.getByText(/Grand Prize: removed 1 winner/)).toBeInTheDocument()
  })
})
