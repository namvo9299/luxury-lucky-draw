import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ParticipantsPage from '@/pages/ParticipantsPage'
import { useEventStore } from '@/store/eventStore'
import { COMPACT_QUERY, mockMatchMedia } from '@/tests/matchMedia'
import type { WinnerRecord } from '@/types'
import { person, resetStore, seed } from './testUtils'

const PEOPLE = [
  person('E001', 'Nguyễn Văn An', 'IT', 'an@example.com'),
  person('E002', 'Trần Thị Bình', 'HR', 'binh@example.com'),
  person('E003', 'Lê Hoàng Cường', 'IT'),
  person(undefined, 'Đặng Thu Hà', 'HR'),
]

function bodyRows(): HTMLElement[] {
  const table = screen.getByRole('table', { name: 'Participant list' })
  return within(table).getAllByRole('row').slice(1)
}

function names(): string[] {
  return bodyRows().map((r) => within(r).getAllByRole('cell')[1]!.textContent ?? '')
}

describe('ParticipantsPage', () => {
  beforeEach(resetStore)

  it('shows the empty state with import and template actions', () => {
    render(<ParticipantsPage />)
    expect(screen.getByText('No participants yet')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Import Excel' })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'Download template' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Export participants' })).toBeDisabled()
  })

  it('lists participants with generated-ID badge and win counts', () => {
    const win: WinnerRecord = {
      id: 'w1',
      prizeId: 'p1',
      prizeName: 'Grand Prize',
      participantId: 'emp:E002',
      snapshot: { fullName: 'Trần Thị Bình' },
      batchId: 'b1',
      sequence: 1,
      drawnAt: '2026-12-01T12:00:00.000Z',
    }
    seed(PEOPLE, [win])
    render(<ParticipantsPage />)
    expect(screen.getByText('4 of 4 participants')).toBeInTheDocument()
    const ha = bodyRows().find((r) => r.textContent?.includes('Đặng Thu Hà'))!
    expect(within(ha).getByText('Generated ID')).toBeInTheDocument()
    const binh = bodyRows().find((r) => r.textContent?.includes('Trần Thị Bình'))!
    expect(within(binh).getAllByRole('cell')[4]).toHaveTextContent('1')
  })

  it('searches without diacritics and by employee ID or email', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)
    const search = screen.getByRole('searchbox', { name: 'Search participants' })

    await user.type(search, 'nguyen')
    await waitFor(() => expect(names()).toEqual(['Nguyễn Văn An']))

    await user.clear(search)
    await user.type(search, 'dang thu')
    await waitFor(() => expect(names()).toEqual(['Đặng Thu Hà']))

    await user.clear(search)
    await user.type(search, 'e003')
    await waitFor(() => expect(names()).toEqual(['Lê Hoàng Cường']))

    await user.clear(search)
    await user.type(search, 'binh@')
    await waitFor(() => expect(names()).toEqual(['Trần Thị Bình']))

    await user.clear(search)
    await user.type(search, 'zzz')
    expect(await screen.findByText('No matches')).toBeInTheDocument()
  })

  it('filters by department and sorts by name', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)

    await user.click(screen.getByRole('combobox', { name: 'Filter by department' }))
    await user.click(await screen.findByRole('option', { name: 'HR' }))
    await waitFor(() => expect(names()).toEqual(['Trần Thị Bình', 'Đặng Thu Hà']))
    expect(screen.getByText('2 of 4 participants')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sort by Full name' }))
    expect(names()).toEqual(['Đặng Thu Hà', 'Trần Thị Bình'])
    await user.click(screen.getByRole('button', { name: 'Sort by Full name' }))
    expect(names()).toEqual(['Trần Thị Bình', 'Đặng Thu Hà'])
  })

  it('paginates 50 per page', async () => {
    const user = userEvent.setup()
    seed(Array.from({ length: 120 }, (_, i) => person(`X${String(i).padStart(3, '0')}`, `Person ${i}`)))
    render(<ParticipantsPage />)
    expect(bodyRows()).toHaveLength(50)
    expect(screen.getByText('1–50 of 120')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('101–120 of 120')).toBeInTheDocument()
    expect(bodyRows()).toHaveLength(20)
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('adds a participant with inline validation', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)
    await user.click(screen.getByRole('button', { name: 'Add participant' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add participant' })

    await user.click(within(dialog).getByRole('button', { name: 'Add participant' }))
    expect(within(dialog).getByText('Full name is required.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Employee ID'), 'e001')
    await user.type(within(dialog).getByLabelText(/Full name/), 'Võ Thị Mai')
    await user.type(within(dialog).getByLabelText('Email'), 'mai-at-example')
    expect(within(dialog).getByText('This does not look like a valid email address. It will still be saved.')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Add participant' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Employee ID e001 is already used by Nguyễn Văn An.')

    await user.clear(within(dialog).getByLabelText('Employee ID'))
    await user.type(within(dialog).getByLabelText('Employee ID'), 'E010')
    await user.type(within(dialog).getByLabelText('Department'), 'Finance')
    await user.click(within(dialog).getByRole('button', { name: 'Add participant' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const added = useEventStore.getState().data.participants.find((p) => p.fullName === 'Võ Thị Mai')
    expect(added).toMatchObject({ id: 'emp:E010', employeeId: 'E010', department: 'Finance', email: 'mai-at-example' })
  })

  it('edits a participant and reports an employee ID conflict', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)
    await user.click(screen.getByRole('button', { name: 'Edit Lê Hoàng Cường' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit participant' })
    expect(within(dialog).getByText(/does not change the internal ID \(emp:E003\)/)).toBeInTheDocument()

    const idInput = within(dialog).getByLabelText('Employee ID')
    await user.clear(idInput)
    await user.type(idInput, 'E002')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Employee ID E002 is already used by Trần Thị Bình.')

    await user.clear(idInput)
    await user.type(idInput, 'E033')
    const nameInput = within(dialog).getByLabelText(/Full name/)
    await user.clear(nameInput)
    await user.type(nameInput, 'Lê Hoàng Cường Jr')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const p = useEventStore.getState().data.participants.find((x) => x.id === 'emp:E003')
    expect(p).toMatchObject({ employeeId: 'E033', fullName: 'Lê Hoàng Cường Jr' })
  })

  it('shows details with wins and deletes a winner while keeping history', async () => {
    const user = userEvent.setup()
    const win: WinnerRecord = {
      id: 'w1',
      prizeId: 'p1',
      prizeName: 'Grand Prize',
      participantId: 'emp:E001',
      snapshot: { fullName: 'Nguyễn Văn An' },
      batchId: 'b1',
      sequence: 7,
      drawnAt: '2026-12-01T12:00:00.000Z',
    }
    seed(PEOPLE, [win])
    render(<ParticipantsPage />)

    await user.click(screen.getByRole('button', { name: 'View details of Nguyễn Văn An' }))
    const details = await screen.findByRole('dialog', { name: 'Nguyễn Văn An' })
    expect(within(details).getByText('Grand Prize')).toBeInTheDocument()
    expect(within(details).getByText('Draw #7')).toBeInTheDocument()
    expect(within(details).getByText(/identified by their employee ID/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Delete Nguyễn Văn An' }))
    const confirm = await screen.findByRole('dialog', { name: 'Delete Nguyễn Văn An?' })
    expect(within(confirm).getByText(/Their winner record is kept in the results history/)).toBeInTheDocument()
    await user.click(within(confirm).getByRole('button', { name: 'Delete participant' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const data = useEventStore.getState().data
    expect(data.participants.some((p) => p.id === 'emp:E001')).toBe(false)
    expect(data.winners).toHaveLength(1)
    expect(names()).not.toContain('Nguyễn Văn An')
  })
})

describe('ParticipantsPage on a compact layout', () => {
  let media: ReturnType<typeof mockMatchMedia>

  beforeEach(async () => {
    media = mockMatchMedia(COMPACT_QUERY)
    await resetStore()
  })
  afterEach(() => media.restore())

  const cards = () => within(screen.getByRole('list', { name: 'Participant list' })).getAllByRole('listitem')
  const cardNames = () => cards().map((c) => within(c).getAllByRole('button')[0]!.textContent)

  it('lists cards instead of a table', () => {
    seed(PEOPLE)
    render(<ParticipantsPage />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(cardNames()).toEqual(PEOPLE.map((p) => p.fullName))
    expect(cards()[0]).toHaveTextContent('E001 · IT')
    expect(cards()[0]).toHaveTextContent('an@example.com')
    expect(within(cards()[3]!).getByText('Generated ID')).toBeInTheDocument()
  })

  it('sorts with the select', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)
    const sort = screen.getByRole('combobox', { name: 'Sort participants' })
    expect(sort).toHaveTextContent('Order added')

    await user.click(sort)
    await user.click(await screen.findByRole('option', { name: 'Name A to Z' }))
    expect(cardNames()).toEqual(['Đặng Thu Hà', 'Lê Hoàng Cường', 'Nguyễn Văn An', 'Trần Thị Bình'])

    await user.click(sort)
    await user.click(await screen.findByRole('option', { name: 'ID descending' }))
    expect(cardNames()).toEqual(['Lê Hoàng Cường', 'Trần Thị Bình', 'Nguyễn Văn An', 'Đặng Thu Hà'])
  })

  it('opens details from the name, and edits and deletes from the menu', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)

    await user.click(screen.getByRole('button', { name: 'View details of Trần Thị Bình' }))
    expect(await screen.findByRole('dialog', { name: 'Trần Thị Bình' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Actions for Trần Thị Bình' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    const edit = await screen.findByRole('dialog', { name: 'Edit participant' })
    expect(within(edit).getByLabelText('Employee ID')).toHaveValue('E002')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Actions for Trần Thị Bình' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const confirm = await screen.findByRole('dialog', { name: 'Delete Trần Thị Bình?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete participant' }))
    await waitFor(() => expect(cardNames()).not.toContain('Trần Thị Bình'))
  })

  it('keeps import and add in the header and moves the rest to a menu', async () => {
    const user = userEvent.setup()
    seed(PEOPLE)
    render(<ParticipantsPage />)
    expect(screen.getByRole('button', { name: 'Import Excel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add participant' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export participants' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    expect(await screen.findByRole('menuitem', { name: 'Download template' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Export participants' })).toBeInTheDocument()
  })
})
