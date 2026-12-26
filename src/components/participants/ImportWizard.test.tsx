import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ParticipantsPage from '@/pages/ParticipantsPage'
import { useEventStore } from '@/store/eventStore'
import { workbookFromRows, writeBuffer } from '@/tests/excel'
import { mockMatchMedia } from '@/tests/matchMedia'
import { person, resetStore, seed } from './testUtils'

function xlsxFile(sheets: Record<string, unknown[][]>, name = 'guests.xlsx'): File {
  return new File([writeBuffer(workbookFromRows(sheets))], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

function tile(key: string): HTMLElement {
  return screen.getByTestId(`stat-${key}`)
}

describe('ImportWizard', () => {
  beforeEach(resetStore)

  it('imports a workbook end-to-end: upload → auto-mapping → review stats → confirm', async () => {
    const user = userEvent.setup()
    seed([person('E002', 'Trần Thị Bình', 'HR')])
    render(<ParticipantsPage />)

    await user.click(screen.getByRole('button', { name: 'Import Excel' }))
    const dialog = await screen.findByRole('dialog', { name: 'Import participants' })

    const file = xlsxFile({
      Guests: [
        ['Mã NV', 'Họ và tên', 'Phòng ban', 'Email', 'Size áo'],
        ['E001', 'Nguyễn Văn An', 'IT', 'an@example.com', 'M'],
        ['E002', 'Trần Thị Bình', 'HR', 'binh@example.com', 'S'],
        ['E001', 'Lê Văn Trùng', 'IT', '', ''],
        ['', '', '', '', ''],
        ['E003', '', 'QA', '', ''],
        ['', 'Phạm Minh Châu', 'Sales', 'not-an-email', 'L'],
      ],
    })
    await user.upload(within(dialog).getByLabelText('Choose a spreadsheet file'), file)

    // Single non-empty sheet: straight to mapping, prefilled by autoMap.
    expect(await within(dialog).findByText('Match each field to a column of your file. Full name is required.')).toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Employee ID column' })).toHaveTextContent('Mã NV')
    expect(within(dialog).getByRole('combobox', { name: 'Full name column' })).toHaveTextContent('Họ và tên')
    expect(within(dialog).getByRole('combobox', { name: 'Department column' })).toHaveTextContent('Phòng ban')
    expect(within(dialog).getByRole('combobox', { name: 'Email column' })).toHaveTextContent('Email')
    expect(within(dialog).getByText('Unmapped columns are kept as extra info: Size áo')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Next' }))

    expect(within(tile('statTotal')).getByText('6')).toBeInTheDocument()
    expect(within(tile('statWillImport')).getByText('2')).toBeInTheDocument()
    expect(within(tile('statDuplicatesInFile')).getByText('1')).toBeInTheDocument()
    expect(within(tile('statAlreadyExist')).getByText('1')).toBeInTheDocument()
    expect(within(tile('statInvalid')).getByText('1')).toBeInTheDocument()
    expect(within(tile('statEmptySkipped')).getByText('1')).toBeInTheDocument()
    expect(within(tile('statWarnings')).getByText('2')).toBeInTheDocument()

    // Duplicates are reported with translated messages and Excel row numbers.
    const issues = within(dialog).getByRole('table', { name: 'Issues' })
    const dupRow = within(issues).getByText('This employee ID appears earlier in the file; the row is skipped.').closest('tr')!
    expect(within(dupRow).getByText('4')).toBeInTheDocument()
    expect(within(issues).getByText('This employee ID is already in the participant list; the row is skipped.')).toBeInTheDocument()

    // Filter to warnings only.
    await user.click(within(dialog).getByRole('button', { name: 'Warnings (2)' }))
    expect(within(issues).queryByText('This employee ID appears earlier in the file; the row is skipped.')).not.toBeInTheDocument()
    expect(within(issues).getByText('The email address does not look valid. It is kept as is.')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Import 2 participants' }))
    expect(await within(dialog).findByText('Import complete')).toBeInTheDocument()
    expect(within(dialog).getByText('2 participants added to the list.')).toBeInTheDocument()

    const stored = useEventStore.getState().data.participants
    expect(stored.map((p) => p.fullName)).toEqual(['Trần Thị Bình', 'Nguyễn Văn An', 'Phạm Minh Châu'])
    expect(stored[1]?.extra).toEqual({ 'Size áo': 'M' })
    expect(stored[2]?.id.startsWith('gen:')).toBe(true)

    await user.click(within(dialog).getAllByRole('button', { name: 'Close' })[0]!)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument()
  })

  it('asks for a sheet when several have data, and blocks review until Full name is mapped', async () => {
    const user = userEvent.setup()
    render(<ParticipantsPage />)
    await user.click(screen.getAllByRole('button', { name: 'Import Excel' })[0]!)
    const dialog = await screen.findByRole('dialog')

    const file = xlsxFile({
      Notes: [['Anything'], ['x']],
      Staff: [
        ['Code', 'Something'],
        ['A1', 'Alice'],
      ],
    })
    await user.upload(within(dialog).getByLabelText('Choose a spreadsheet file'), file)

    const group = await within(dialog).findByRole('radiogroup')
    await user.click(within(group).getByRole('radio', { name: /Staff/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Next' }))

    expect(within(dialog).getByRole('combobox', { name: 'Full name column' })).toHaveTextContent('Not mapped')
    expect(within(dialog).getByText('Map a column to Full name to continue.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Next' })).toBeDisabled()

    await user.click(within(dialog).getByRole('combobox', { name: 'Full name column' }))
    await user.click(await screen.findByRole('option', { name: 'Something' }))
    await user.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(within(tile('statWillImport')).getByText('1')).toBeInTheDocument()

    // Back twice returns to the sheet list.
    await user.click(within(dialog).getByRole('button', { name: 'Back' }))
    await user.click(within(dialog).getByRole('button', { name: 'Back' }))
    expect(within(dialog).getByRole('radiogroup')).toBeInTheDocument()
  })

  it('shows translated errors for unsupported and unreadable files', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<ParticipantsPage />)
    await user.click(screen.getAllByRole('button', { name: 'Import Excel' })[0]!)
    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByLabelText('Choose a spreadsheet file')

    await user.upload(input, new File(['hello'], 'notes.txt', { type: 'text/plain' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This file type is not supported. Use .xlsx, .xls or .csv.')

    await user.upload(input, new File(['not a zip'], 'broken.xlsx'))
    await waitFor(() =>
      expect(within(dialog).getByRole('alert')).toHaveTextContent('The file could not be read as a spreadsheet.'),
    )
  })
})

describe('ImportWizard on a phone', () => {
  let media: ReturnType<typeof mockMatchMedia>

  beforeEach(async () => {
    media = mockMatchMedia('(max-width: 639.98px)', '(pointer: coarse)')
    await resetStore()
  })
  afterEach(() => media.restore())

  it('shows a compact stepper, touch copy and an issue list', async () => {
    const user = userEvent.setup()
    render(<ParticipantsPage />)
    await user.click(screen.getAllByRole('button', { name: 'Import Excel' })[0]!)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Step 1 of 5')).toBeInTheDocument()
    expect(within(dialog).getByText('Tap to choose your Excel file')).toBeInTheDocument()

    const rows = [
      ['Employee ID', 'Full name'],
      ['E1', 'Alice'],
      ['E1', 'Bob'],
    ]
    await user.upload(within(dialog).getByLabelText('Choose a spreadsheet file'), xlsxFile({ Guests: rows }))
    expect(await within(dialog).findByText('Step 3 of 5')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Next' }))

    expect(within(dialog).queryByRole('table')).not.toBeInTheDocument()
    const issue = within(within(dialog).getByRole('list', { name: 'Issues' })).getByRole('listitem')
    expect(issue).toHaveTextContent('Row 3 · Employee ID')
    expect(issue).toHaveTextContent('This employee ID appears earlier in the file; the row is skipped.')
    expect(within(tile('statDuplicatesInFile')).getByText('1')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Import 1 participant' }))
    expect(within(dialog).getByText('Step 5 of 5')).toBeInTheDocument()
  })
})
