import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PrizesPage from '@/pages/PrizesPage'
import { SAMPLE_PRIZES } from '@/services/excel/sample'
import { useEventStore } from '@/store/eventStore'
import { selectPrizesSorted } from '@/store/selectors'
import { makeParticipant } from '@/tests/fixtures'
import { COMPACT_QUERY, mockMatchMedia } from '@/tests/matchMedia'
import type { PrizeInput } from '@/services/draw'

const store = () => useEventStore.getState()

function seedPrize(input: Partial<PrizeInput> & { name: string }) {
  let id = ''
  act(() => {
    const r = store().addPrize({ quantity: 1, eligibility: 'allow-previous', ...input })
    if (!r.ok) throw new Error(r.error.code)
    id = r.value.prize.id
  })
  return id
}

function prizeNames(): string[] {
  const list = screen.getByRole('list', { name: 'Prizes in draw order' })
  return within(list)
    .getAllByRole('listitem')
    .map((li) => li.getAttribute('aria-label') ?? '')
}

describe('PrizesPage', () => {
  beforeEach(async () => {
    window.location.hash = '#/prizes'
    await act(async () => {
      await store().hydrate()
      await store().resetApplication()
    })
  })

  it('shows the empty state and loads the sample prizes with their rules', async () => {
    const user = userEvent.setup()
    render(<PrizesPage />)
    expect(screen.getByText('No prizes yet')).toBeInTheDocument()
    expect(screen.getByText('0 prizes · 0 winner slots')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Load sample prizes' })[0]!)

    const prizes = selectPrizesSorted(store().data)
    expect(prizes).toHaveLength(5)
    expect(prizes.map((p) => [p.name, p.quantity, p.eligibility])).toEqual(
      SAMPLE_PRIZES.map((p) => [p.name, p.quantity, p.eligibility]),
    )
    expect(prizeNames()).toEqual(SAMPLE_PRIZES.map((p) => p.name))
    expect(screen.getByText('5 prizes · 38 winner slots')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load sample prizes' })).not.toBeInTheDocument()
  })

  it('creates a prize from the dialog', async () => {
    const user = userEvent.setup()
    render(<PrizesPage />)
    await user.click(screen.getAllByRole('button', { name: 'Add prize' })[0]!)
    const dialog = await screen.findByRole('dialog', { name: 'Add prize' })

    // name is required
    await user.click(within(dialog).getByRole('button', { name: 'Add prize' }))
    expect(within(dialog).getByText('Enter a prize name.')).toBeInTheDocument()
    expect(store().data.prizes).toHaveLength(0)

    await user.type(within(dialog).getByLabelText('Name'), 'Golden Ticket')
    await user.type(within(dialog).getByLabelText('Description'), 'A trip for two')
    const qty = within(dialog).getByLabelText('Quantity')
    await user.clear(qty)
    await user.type(qty, '3')
    await user.type(within(dialog).getByLabelText('Value (optional)'), 'Paris')
    await user.click(within(dialog).getByRole('radio', { name: /Exclude previous winners/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Add prize' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store().data.prizes).toHaveLength(1)
    expect(store().data.prizes[0]).toMatchObject({
      name: 'Golden Ticket',
      description: 'A trip for two',
      quantity: 3,
      value: 'Paris',
      eligibility: 'exclude-previous',
      enabled: true,
    })
    const row = screen.getByRole('listitem', { name: 'Golden Ticket' })
    expect(within(row).getByText('Previous winners excluded')).toBeInTheDocument()
    expect(within(row).getByText('0 / 3 drawn')).toBeInTheDocument()
    expect(within(row).getByText('Not started')).toBeInTheDocument()
  })

  it('edits a prize', async () => {
    const user = userEvent.setup()
    const id = seedPrize({ name: 'Watch', quantity: 2 })
    render(<PrizesPage />)
    await user.click(screen.getByRole('button', { name: 'Edit Watch' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit prize' })
    const name = within(dialog).getByLabelText('Name')
    expect(name).toHaveValue('Watch')
    await user.clear(name)
    await user.type(name, 'Smart Watch')
    await user.click(within(dialog).getByRole('radio', { name: /Exclude previous winners/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store().data.prizes.find((p) => p.id === id)).toMatchObject({ name: 'Smart Watch', eligibility: 'exclude-previous' })
    expect(screen.getByRole('listitem', { name: 'Smart Watch' })).toBeInTheDocument()
  })

  it('rejects a quantity below the winners already drawn', async () => {
    const user = userEvent.setup()
    act(() => {
      store().addParticipants(Array.from({ length: 5 }, (_, i) => makeParticipant(i + 1)))
    })
    const id = seedPrize({ name: 'Bike', quantity: 3 })
    await act(async () => {
      const r = await store().draw(id, 2)
      expect(r.ok).toBe(true)
    })
    render(<PrizesPage />)
    expect(screen.getByText('2 / 3 drawn')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit Bike' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit prize' })
    expect(within(dialog).getByText(/2 already drawn/)).toBeInTheDocument()
    const qty = within(dialog).getByLabelText('Quantity')
    await user.clear(qty)
    await user.type(qty, '1')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Quantity can’t be lower than the 2 winners already drawn.')
    expect(store().data.prizes.find((p) => p.id === id)?.quantity).toBe(3)
  })

  it('disabling a prize makes "Draw this prize" unavailable', async () => {
    const user = userEvent.setup()
    const id = seedPrize({ name: 'Phone' })
    render(<PrizesPage />)
    const row = screen.getByRole('listitem', { name: 'Phone' })
    expect(within(row).getByRole('button', { name: 'Draw this prize' })).toBeEnabled()

    await user.click(within(row).getByRole('switch', { name: 'Enable Phone' }))
    expect(store().data.prizes.find((p) => p.id === id)?.enabled).toBe(false)
    expect(within(row).getByRole('button', { name: 'Draw this prize' })).toBeDisabled()
    expect(within(row).getByText('Disabled')).toBeInTheDocument()
  })

  it('"Draw this prize" sets the current prize and opens the draw page', async () => {
    const user = userEvent.setup()
    const id = seedPrize({ name: 'Camera' })
    render(<PrizesPage />)
    await user.click(screen.getByRole('button', { name: 'Draw this prize' }))
    expect(store().data.currentPrizeId).toBe(id)
    expect(window.location.hash).toBe('#/draw')
    expect(within(screen.getByRole('listitem', { name: 'Camera' })).getByText('Current')).toBeInTheDocument()
  })

  it('reorders with the up/down buttons', async () => {
    const user = userEvent.setup()
    seedPrize({ name: 'A' })
    seedPrize({ name: 'B' })
    seedPrize({ name: 'C' })
    render(<PrizesPage />)
    expect(screen.getByRole('button', { name: 'Move A up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move C down' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Move C up' }))
    expect(prizeNames()).toEqual(['A', 'C', 'B'])
    await user.click(screen.getByRole('button', { name: 'Move A down' }))
    expect(prizeNames()).toEqual(['C', 'A', 'B'])
    expect(selectPrizesSorted(store().data).map((p) => p.name)).toEqual(['C', 'A', 'B'])
  })

  it('requires typing the name to delete a prize with winners, and removes its winners', async () => {
    const user = userEvent.setup()
    act(() => {
      store().addParticipants(Array.from({ length: 4 }, (_, i) => makeParticipant(i + 1)))
    })
    const id = seedPrize({ name: 'Voucher', quantity: 3 })
    seedPrize({ name: 'Mug' })
    await act(async () => {
      await store().draw(id, 2)
    })
    render(<PrizesPage />)
    await user.click(screen.getByRole('button', { name: 'Delete Voucher' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Voucher?' })
    expect(within(dialog).getByText(/2 winner records for this prize will be deleted/)).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Delete prize' })
    expect(confirm).toBeDisabled()

    await user.type(within(dialog).getByLabelText('Type Voucher to confirm'), 'Voucher')
    expect(confirm).toBeEnabled()
    await user.click(confirm)

    await waitFor(() => expect(store().data.prizes.map((p) => p.name)).toEqual(['Mug']))
    expect(store().data.winners).toHaveLength(0)
    await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Voucher' })).not.toBeInTheDocument())
  })

  it('deletes a prize without winners after a plain confirm', async () => {
    const user = userEvent.setup()
    seedPrize({ name: 'Pen' })
    render(<PrizesPage />)
    await user.click(screen.getByRole('button', { name: 'Delete Pen' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Pen?' })
    expect(within(dialog).queryByLabelText(/to confirm/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete prize' }))
    await waitFor(() => expect(store().data.prizes).toHaveLength(0))
  })
})

describe('PrizesPage on a compact layout', () => {
  let media: ReturnType<typeof mockMatchMedia>

  beforeEach(async () => {
    media = mockMatchMedia(COMPACT_QUERY)
    await act(async () => {
      await store().hydrate()
      await store().resetApplication()
    })
  })
  afterEach(() => media.restore())

  it('reorders cards with the move buttons, keeping focus on the moved prize', async () => {
    const user = userEvent.setup()
    seedPrize({ name: 'A' })
    seedPrize({ name: 'B' })
    seedPrize({ name: 'C' })
    render(<PrizesPage />)
    expect(screen.getByRole('listitem', { name: 'A' })).not.toHaveAttribute('draggable', 'true')
    expect(screen.getByRole('button', { name: 'Move A up' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Move C up' }))
    expect(prizeNames()).toEqual(['A', 'C', 'B'])
    expect(screen.getByRole('button', { name: 'Move C up' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Move A down' }))
    expect(selectPrizesSorted(store().data).map((p) => p.name)).toEqual(['C', 'A', 'B'])
  })

  it('offers enable, draw, edit and delete on the card', async () => {
    const user = userEvent.setup()
    seedPrize({ name: 'Phone' })
    render(<PrizesPage />)
    const card = screen.getByRole('listitem', { name: 'Phone' })
    expect(within(card).getByRole('button', { name: 'Edit Phone' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Delete Phone' })).toBeInTheDocument()
    expect(within(card).getByRole('progressbar', { name: 'Draw progress for Phone' })).toBeInTheDocument()
    await user.click(within(card).getByRole('switch', { name: 'Enable Phone' }))
    expect(within(card).getByRole('button', { name: 'Draw this prize' })).toBeDisabled()
  })
})
